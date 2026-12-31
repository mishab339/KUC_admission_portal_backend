import { createHash } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '@/modules/auth/interface/jwt-payload.interface';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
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
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';
    if (
      typeof payload?.sub !== 'string' ||
      !payload.sub ||
      !payload.role ||
      payload.kind !== 'access' ||
      !payload.sid ||
      (isProduction && !Number.isFinite(payload.exp))
    )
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
      !user.refreshToken ||
      payload.sid !==
        createHash('sha256').update(user.refreshToken).digest('hex')
    ) {
      throw new UnauthorizedException('Session expired');
    }
    const college = user.role === UserRole.COLLEGE
      ? await this.collegeService.requireActiveCollege(user.id)
      : undefined;
    const staff =
      user.role === UserRole.SECTION
        ? await this.sectionStaffService.requireActiveStaff(user.id)
        : undefined;
    return {
      id: user.id,
      sid: payload.sid,
      email: user.email,
      role: user.role,
      college,
      staffId: staff?.id,
      staffName: staff?.staffName,
    };
  }
}
