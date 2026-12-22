import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';

@Injectable()
export class RpcAuthGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const data = ctx.switchToRpc().getData();
    return data?.authToken === process.env.SERVICE_TOKEN;
  }
}
