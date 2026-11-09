import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload, RefreshJwtPayload } from '@/modules/auth/interface/jwt-payload.interface';
import { Request } from 'express';

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor(private configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_REFRESH_SECRET') as string,
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: RefreshJwtPayload) {
  
    const refreshToken = req
      .get('authorization')
      ?.replace('Bearer ', '')
      .trim();
     
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token not found');
    }
    
    return {
      id: payload.sub,
      // email: payload.email,
      // role: payload.role,
      refreshToken,
    };
  }
}
