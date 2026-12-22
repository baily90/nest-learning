import { Module } from '@nestjs/common';
import { OrderService } from './order.service';
import { QueueModule } from '../queue/queue.module';

@Module({
  imports: [QueueModule],
  providers: [OrderService],
  exports: [OrderService],
})
export class OrderModule {}
