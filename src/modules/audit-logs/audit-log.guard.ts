import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request, Response } from 'express';
import { isUUID } from 'class-validator';
import { AuditLogService } from './audit-log.service';

// Register before authentication so rejected requests are recorded too.
@Injectable()
export class AuditLogGuard implements CanActivate {
  constructor(private readonly audit: AuditLogService) {}

  canActivate(context: ExecutionContext) {
    if (context.getType() !== 'http') return true;
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { user?: { id?: string; role?: string } }>();
    const response = http.getResponse<Response>();
    const module = context.getClass().name.replace(/Controller$/, '');
    if (module === 'Health') return true;
    const action = context.getHandler().name;
    const targetId = Object.entries(request.params).find(([key, value]) =>
      /^(id|[a-z]+Id)$/i.test(key) && typeof value === 'string' && isUUID(value))?.[1];

    // Express emits close after the final status is set, including client disconnects.
    response.once('close', () => {
      const statusCode = response.writableFinished ? response.statusCode : null;
      const outcome = statusCode === null ? 'interrupted'
        : statusCode === 401 || statusCode === 403 ? 'denied'
        : statusCode >= 400 ? 'failed' : 'success';
      const read = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
      if (read && outcome === 'success' && !/download|export|print/i.test(action)) return;
      void this.audit.record({
        module, action: request.method + ' ' + action, outcome, statusCode,
        actorId: request.user?.id ?? null, role: request.user?.role ?? 'anonymous',
        targetId: typeof targetId === 'string' ? targetId : null,
        ipAddress: request.ip ?? null,
      });
    });
    return true;
  }
}
