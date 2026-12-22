import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';

@Injectable()
export class TraceMiddleware implements NestMiddleware {
  use(req: any, res: any, next: () => void) {
    const traceId = req.headers['x-trace-id'] ?? randomUUID();
    req.traceId = traceId;
    res.setHeader('x-trace-id', traceId);

    const start = Date.now();
    res.on('finish', () => {
      console.log(`${req.method} ${req.url} 耗时 ${Date.now() - start}ms traceId=${traceId}`);
    });

    next();
  }
}
