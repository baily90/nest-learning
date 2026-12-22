import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { ProductRepository } from './product.repository';
import { RedisService } from '../redis/redis.service';

export const TAX_RATE = Symbol('TAX_RATE');

@Injectable()
export class ProductService {
  constructor(
    private readonly repo: ProductRepository,
    private readonly redis: RedisService,
    @Inject(TAX_RATE) private readonly taxRate: number,
  ) {}

  async list(page: number, size: number) {
    const cacheKey = `products:list:${page}:${size}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const products = this.repo.findAll(page, size).map((p) => ({
      ...p,
      priceWithTax: p.price * (1 + this.taxRate),
    }));
    await this.redis.set(cacheKey, JSON.stringify(products), 60);
    return products;
  }

  findById(id: number) {
    const product = this.repo.findById(id);
    if (!product) throw new NotFoundException('商品不存在');
    return { ...product, priceWithTax: product.price * (1 + this.taxRate) };
  }

  async create(dto: { name: string; price: number }) {
    const product = this.repo.create(dto);
    // Cache Aside：写后删缓存
    const keys = await this.redis.keys('products:list:*');
    for (const k of keys) await this.redis.del(k);
    return product;
  }
}
