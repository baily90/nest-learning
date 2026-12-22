import { IsString, IsNotEmpty, IsInt, Min, IsOptional } from 'class-validator';

export class CreateProductDto {
  @IsString() @IsNotEmpty()
  name: string;

  @IsInt() @Min(0)
  price: number;

  @IsOptional() @IsString()
  description?: string;
}
