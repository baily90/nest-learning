import {
  Controller, Get, Post, Param, Query, Body, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ProductService } from './product.service';

@Controller('products')
export class ProductController {
  constructor(private readonly service: ProductService) {}

  // GET /products?page=1&size=10  分页列表
  @Get()
  list(@Query('page') page = '1', @Query('size') size = '10') {
    return this.service.list(Number(page), Number(size));
  }

  // GET /products/:id  单个商品
  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.service.findById(Number(id));
  }

  // POST /products  创建商品，返回 201
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: { name: string; price: number }) {
    return this.service.create(dto);
  }
}
