import { Module } from '@nestjs/common';
import { OrderStateMachine } from './order-state.machine';

@Module({
  providers: [{ provide: 'OrderStateMachine', useValue: OrderStateMachine }],
  exports: ['OrderStateMachine'],
})
export class WorkflowModule {}
