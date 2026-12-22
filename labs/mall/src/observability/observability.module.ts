import { Module } from '@nestjs/common';
import { Tracer } from './tracer';

@Module({
  providers: [Tracer],
  exports: [Tracer],
})
export class ObservabilityModule {}
