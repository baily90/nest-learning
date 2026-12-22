import { Controller, Sse } from '@nestjs/common';
import { Observable, interval, map } from 'rxjs';

@Controller('events')
export class EventsController {
  @Sse('stock')
  stockUpdates(): Observable<MessageEvent> {
    return interval(1000).pipe(
      map((i) => ({ data: { stock: Math.floor(Math.random() * 100) } } as MessageEvent)),
    );
  }
}
