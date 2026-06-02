// import { Logger, UnauthorizedException } from '@nestjs/common';
// import { BCRYPT_ROUNDS } from '../../../common/constants/bcrypt.constant';
// import { InjectRepository } from '@nestjs/typeorm';
// import { Application } from '../entities/application.entity';
// import { Applicant } from '../entities/applicant.entity';
// import { ApplicantRefreshToken } from '../entities/applicant-refresh-token.entity';
// import { Repository } from 'typeorm';
// import * as crypto from 'crypto';
// import * as bcrypt from 'bcrypt';
// import { JwtService } from '@nestjs/jwt';
// import { ConfigService } from '@nestjs/config';
// import { TokenPair } from '../interfaces/token-pair.interfaces';
// import { JwtPayload } from '../interfaces/Jwt-payload.interfaces';

// export class TokenService {
//   private readonly logger = new Logger(TokenService.name);

//   private readonly accessTokenSecret: string;
//   private readonly refreshTokenSecret: string;
//   private readonly accessTokenTtl: number;
//   private readonly refreshTokenTtl: number;

//   constructor(
//     @InjectRepository(ApplicantRefreshToken)
//     private readonly refreshTokenRepo: Repository<ApplicantRefreshToken>,
//     private readonly jwtService: JwtService,
//     private readonly configService: ConfigService,
//   ) {
//     this.accessTokenSecret =
//       this.configService.getOrThrow<string>('JWT_SECRET');
//     this.refreshTokenSecret =
//       this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
//     this.accessTokenTtl = this.configService.get<number>(
//       'JWT_ACCESS_TTL_SECONDS',
//       900,
//     ); // 15 min
//     this.refreshTokenTtl = this.configService.get<number>(
//       'JWT_REFRESH_TTL_SECONDS',
//       2592000,
//     ); // 30 days
//   }

//   async issueTokenPair(
//     applicantId: string,
//     applicationNumber: string,
//     meta: { ipAddress?: string; userAgent?: string } = {},
//   ): Promise<TokenPair> {
//     const basePayload: Omit<JwtPayload, 'type'> = {
//       sub: applicantId,
//       applicationNumber,
//       role: 'applicant',
//     };

//     const accessToken = this.jwtService.sign(
//       { ...basePayload, type: 'access' } as JwtPayload,
//       { secret: this.accessTokenSecret, expiresIn: this.accessTokenTtl },
//     );

//     const rawRefresh = crypto.randomBytes(64).toString('hex');
//     const refreshHash = await bcrypt.hash(rawRefresh, BCRYPT_ROUNDS);

//     const refreshRecord = this.refreshTokenRepo.create({
//       applicantId,
//       tokenHash: refreshHash,
//       expiresAt: new Date(Date.now() + this.refreshTokenTtl * 1000),
//       ipAddress: meta.ipAddress ?? null,
//       userAgent: meta.userAgent ?? null,
//     });

//     await this.refreshTokenRepo.save(refreshRecord);

//     // Embed record ID in the refresh JWT so we can look it up efficiently
//     const refreshToken = this.jwtService.sign(
//       {
//         ...basePayload,
//         type: 'refresh',
//         jti: refreshRecord.id,
//       } as JwtPayload & { jti: string },
//       { secret: this.refreshTokenSecret, expiresIn: this.refreshTokenTtl },
//     );

//     return {
//       accessToken,
//       refreshToken,
//       accessTokenExpiresIn: this.accessTokenTtl,
//       refreshTokenExpiresIn: this.refreshTokenTtl,
//     };
//   }

//   async rotateRefreshToken(
//     rawRefreshToken: string,
//     meta: { ipAddress?: string; userAgent?: string } = {},
//   ): Promise<TokenPair> {
//     let payload: JwtPayload & { jti: string };

//     try {
//       payload = this.jwtService.verify(rawRefreshToken, {
//         secret: this.refreshTokenSecret,
//       });
//     } catch (error) {
//       throw new UnauthorizedException('Refresh token is invalid or expired.');
//     }

//     if (payload.type !== 'refresh') {
//       throw new UnauthorizedException('Invalid token type.');
//     }
//     const record = await this.refreshTokenRepo.findOne({
//       where: { id: payload.jti },
//     });

//     if (!record || !record.isValid) {
//       // Possible token reuse — revoke all tokens for this applicant
//       await this.revokeAllForApplicant(payload.sub);
//       throw new UnauthorizedException(
//         'Refresh token has been revoked or expired. Please log in again.',
//       );
//     }
//     record.isRevoked = true;
//     await this.refreshTokenRepo.save(record);
//     return this.issueTokenPair(payload.sub, payload.applicationNumber, meta);
//   }

//   async revokeAllForApplicant(applicantId: string): Promise<void> {
//     await this.refreshTokenRepo.update(
//       { applicantId, isRevoked: false },
//       { isRevoked: true },
//     );
//     this.logger.warn(`All refresh tokens revoked for applicant ${applicantId}`);
//   }

//   async verifyAccessToken(token: string): Promise<JwtPayload> {
//     try {
//       return await this.jwtService.verify<JwtPayload>(token, {
//         secret: this.accessTokenSecret,
//       });
//     } catch (error) {
//       throw new UnauthorizedException('Access token is invalid or expired.');
//     }
//   }
// }
