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

    console.log(payload)
    const user = await this.usersService.findById(payload.sub);

    // if (user.role === UserRole.COLLEGE) {
    //   const college = await this.collegeService.findByEmail(user.email);
    //   payload.collegeId = college.id;
    // }

    // if (user.role === UserRole.SECTION) {
    //   const staff = await this.sectionStaffService.findByEmail(user.email);
    //   payload.staffId = staff.id;
    // }
    if (!user) {
      throw new UnauthorizedException('User not fount');
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account suspended');
    }

    if (user.status === UserStatus.INACTIVE) {
      throw new UnauthorizedException('Account inactive');
    }
    if (user.isRevoked) {
      throw new UnauthorizedException('Session revoked');
    }

    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}
