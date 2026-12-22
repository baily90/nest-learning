import { Injectable } from '@nestjs/common';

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

  findAll(): Product[] {
    return this.products;
  }
}
