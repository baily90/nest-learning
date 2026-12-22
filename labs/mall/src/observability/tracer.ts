import { randomUUID } from 'crypto';

interface Span {
  name: string;
  attributes: Record<string, any>;
  start: number;
}

// 手动埋点工具（概念示意）：生产用 OpenTelemetry SDK + exporter 上报 Jaeger/Tempo
export class Tracer {
  private spans: Span[] = [];

  startSpan(name: string): Span {
    const span: Span = { name, attributes: {}, start: Date.now() };
    this.spans.push(span);
    return span;
  }

  setAttribute(span: Span, key: string, value: any) {
    span.attributes[key] = value;
  }

  end(span: Span) {
    const duration = Date.now() - span.start;
    console.log(JSON.stringify({ trace: span.name, duration, attributes: span.attributes }));
    return { ...span, duration };
  }

  static generateTraceId(): string {
    return randomUUID();
  }
}
