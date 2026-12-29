import { MailModule } from '@/modules/mail/mail.module';
import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { StringValue } from 'ms';
import { AuthController } from '@/modules/auth/auth.controller';
import { AuthService } from '@/modules/auth/services/auth.service';
import { JwtStrategy } from '@/modules/auth/strategies/jwt.strategy';
import { JwtRefreshStrategy } from '@/modules/auth/strategies/jwt-refresh.strategy';
import { LocalStrategy } from '@/modules/auth/strategies/local.strategy';
import { UserModule } from '@/modules/users/users.module';
import { CaptchaService } from '@/modules/auth/services/captcha.service';
import { CollegesModule } from '@/modules/colleges/colleges.module';
import { SectionStaffModule } from '@/modules/section-staffs/section-staffs.module';
import { JwtApplicantStrategy } from '@/modules/auth/strategies/applicant-local.strategy';

@Module({
  imports: [
    MailModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET')!,
        signOptions: {
          expiresIn: (configService.get<string>('JWT_EXPIRES_IN')! ||
            '1d') as StringValue,
        },
      }),
      inject: [ConfigService],
    }),
    UserModule,
    CollegesModule,
    SectionStaffModule,
    // TypeOrmModule.forFeature([User])
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    CaptchaService,
    JwtStrategy,
    JwtRefreshStrategy,
    JwtApplicantStrategy,
    LocalStrategy,
  ],
  exports: [AuthService, JwtModule, JwtStrategy],
})
export class AuthModule {}
