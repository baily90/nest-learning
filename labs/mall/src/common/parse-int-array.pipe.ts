import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';

@Injectable()
export class ParseIntArrayPipe implements PipeTransform {
  transform(value: string): number[] {
    if (!value) return [];
    const arr = value.split(',').map((v) => parseInt(v, 10));
    if (arr.some(isNaN)) {
      throw new BadRequestException('必须是逗号分隔的数字');
    }
    return arr;
  }
}
