import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PointListener } from './point.listener';

@Module({
  imports: [EventEmitterModule.forRoot()],
  providers: [PointListener],
})
export class EventsModule {}
