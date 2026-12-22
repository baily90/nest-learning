import { Logger } from '@nestjs/common';

export class JsonLogger extends Logger {
  log(message: any, ...optionalParams: any[]) {
    super.log(JSON.stringify({ level: 'info', message, ...this.extractContext(optionalParams) }));
  }
  error(message: any, ...optionalParams: any[]) {
    super.error(JSON.stringify({ level: 'error', message, ...this.extractContext(optionalParams) }));
  }
  warn(message: any, ...optionalParams: any[]) {
    super.warn(JSON.stringify({ level: 'warn', message, ...this.extractContext(optionalParams) }));
  }

  private extractContext(params: any[]): Record<string, any> {
    const obj = params.find((p) => typeof p === 'object' && p !== null);
    return obj ?? {};
  }
}
