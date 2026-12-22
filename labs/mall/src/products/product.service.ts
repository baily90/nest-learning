import { Injectable, Inject } from '@nestjs/common';
import { ProductRepository } from './product.repository';

export const TAX_RATE = Symbol('TAX_RATE');

@Injectable()
export class ProductService {
  constructor(
    private readonly repo: ProductRepository,
    @Inject(TAX_RATE) private readonly taxRate: number,
  ) {}

  list() {
    return this.repo.findAll().map((p) => ({
      ...p,
      priceWithTax: p.price * (1 + this.taxRate),
    }));
  }
}
