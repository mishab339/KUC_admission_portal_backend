import { createHash } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '@/modules/auth/interface/jwt-payload.interface';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import { first } from 'rxjs';
import { UsersService } from '@/modules/users/users.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CollegeService } from '@/modules/colleges/services/colleges.service';
import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
    private collegeService: CollegeService,
    private sectionStaffService: SectionStaffServices,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET')!,
    });
  }
  async validate(payload: JwtPayload) {
    console.log(payload);
    if (!payload?.sub || !payload.role || payload.kind !== 'access')
      throw new UnauthorizedException();

    const user = await this.usersService.findById(payload.sub);

    if (
      !user ||
      user.status !== UserStatus.ACTIVE ||
      user.isRevoked ||
      payload.role !== user.role
    ) {
      throw new UnauthorizedException('Account or session is no longer active');
    }
    if (
      process.env.NODE_ENV !== 'development' &&
      (!user.refreshToken ||
        payload.sid !==
          createHash('sha256').update(user.refreshToken).digest('hex'))
    ) {
      throw new UnauthorizedException('Session expired');
    }
    const staff =
      user.role === UserRole.SECTION
        ? await this.sectionStaffService.requireActiveStaff(user.id)
        : undefined;
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      staffId: staff?.id,
      staffName: staff?.staffName,
    };
  }
}
