import { Catch, ExceptionFilter, ArgumentsHost } from '@nestjs/common';
import { throwError } from 'rxjs';

@Catch()
export class RpcExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    return throwError(() => exception);
  }
}
