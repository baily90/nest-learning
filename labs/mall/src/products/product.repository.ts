import { Injectable, NotFoundException } from '@nestjs/common';

export interface Product {
  id: number;
  name: string;
  price: number;
}

@Injectable()
export class ProductRepository {
  // 先模拟数据，第 14 章接真实数据库
  private products: Product[] = [
    { id: 1, name: '键盘', price: 299 },
    { id: 2, name: '鼠标', price: 99 },
  ];

  findAll(page: number, size: number): Product[] {
    const start = (page - 1) * size;
    return this.products.slice(start, start + size);
  }

  findById(id: number): Product | undefined {
    return this.products.find((p) => p.id === id);
  }

  create(dto: { name: string; price: number }): Product {
    const product: Product = { id: this.products.length + 1, ...dto };
    this.products.push(product);
    return product;
  }
}
