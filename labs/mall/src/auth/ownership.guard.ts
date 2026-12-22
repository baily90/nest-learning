import { Injectable, CanActivate, ExecutionContext, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const resourceId = Number(req.params.id);
    if (!resourceId) return true;

    const service = this.reflector.get('OWNERSHIP_SERVICE', ctx.getHandler());
    const resource = await service.findById(resourceId);
    if (!resource) throw new NotFoundException();

    return req.user.role === 'admin' || resource.userId === req.user.id;
  }
}
