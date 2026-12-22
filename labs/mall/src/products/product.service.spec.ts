import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ProductService, TAX_RATE } from './product.service';
import { ProductRepository } from './product.repository';

describe('ProductService', () => {
  let service: ProductService;
  const mockRepo = {
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        ProductService,
        { provide: ProductRepository, useValue: mockRepo },
        { provide: TAX_RATE, useValue: 0.13 },
      ],
    }).compile();
    service = module.get(ProductService);
  });

  it('应返回 单价×数量', () => {
    mockRepo.findById.mockReturnValue({ id: 1, name: '键盘', price: 299 });
    const result = service.findById(1);
    expect(result.priceWithTax).toBeCloseTo(299 * 1.13);
  });

  it('商品不存在时应抛 404', () => {
    mockRepo.findById.mockReturnValue(undefined);
    expect(() => service.findById(999)).toThrow(NotFoundException);
  });
});
