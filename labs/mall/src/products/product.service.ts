import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { ProductRepository } from './product.repository';

export const TAX_RATE = Symbol('TAX_RATE');

@Injectable()
export class ProductService {
  constructor(
    private readonly repo: ProductRepository,
    @Inject(TAX_RATE) private readonly taxRate: number,
  ) {}

  list(page: number, size: number) {
    return this.repo.findAll(page, size).map((p) => ({
      ...p,
      priceWithTax: p.price * (1 + this.taxRate),
    }));
  }

  findById(id: number) {
    const product = this.repo.findById(id);
    if (!product) throw new NotFoundException('商品不存在');
    return { ...product, priceWithTax: product.price * (1 + this.taxRate) };
  }

  create(dto: { name: string; price: number }) {
    return this.repo.create(dto);
  }
}
