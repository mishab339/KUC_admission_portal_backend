import {
  Injectable,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }
  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }

  handleRequest<TUser = any>(
    err: any,
    user: any,
    info: any,
    context: ExecutionContext,
    status?: any,
  ): TUser {
    // console.log(user);
    // console.log(err);
    // console.log(info);
    if (err || !user) {
      const authError =
        info?.message ||
        err?.message ||
        'Invalid token or user not authenticated';
      console.error('Authentication Failed in JwtAuthGuard:', {
        error: authError,
        info,
        err,
      });
      throw err || new UnauthorizedException(authError);
    }
    return user;
  }
}
