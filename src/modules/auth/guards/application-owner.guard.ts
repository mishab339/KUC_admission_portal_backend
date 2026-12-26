import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { DataSource } from 'typeorm';
import { Application } from '@/modules/applications/entities/application.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';

@Injectable()
export class ApplicationOwnerGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext) {
    const { user, params } = context.switchToHttp().getRequest();
    if (!user?.id || !isUUID(params.applicationId)) return false;
    // Staff access also requires the route's application viewing permission.
    if (user.role !== UserRole.APPLICANT)
      return user.role === UserRole.ADMIN || user.role === UserRole.SECTION;

    return this.dataSource.manager.existsBy(Application, {
      id: params.applicationId,
      userId: user.id,
    });
  }
}
