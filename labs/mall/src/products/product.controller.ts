import {
  Controller, Get, Post, Param, Query, Body, HttpCode, HttpStatus, ParseIntPipe,
} from '@nestjs/common';
import { ProductService } from './product.service';
import { ParseIntArrayPipe } from '../common/parse-int-array.pipe';
import { CreateProductDto } from './dto/create-product.dto';

@Controller('products')
export class ProductController {
  constructor(private readonly service: ProductService) {}

  // GET /products?page=1&size=10  分页列表
  @Get()
  list(@Query('page') page = '1', @Query('size') size = '10') {
    return this.service.list(Number(page), Number(size));
  }

  // GET /products/:id  单个商品（id 自动转 number）
  @Get(':id')
  getOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findById(id);
  }

  // POST /products  创建商品，返回 201
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateProductDto) {
    return this.service.create(dto);
  }
}
