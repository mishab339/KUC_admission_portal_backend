// import { BadRequestException, Injectable, Logger } from '@nestjs/common';
// import { InjectRepository } from '@nestjs/typeorm';
// import { OtpLogs } from '@/modules/applications/entities/otp_logs.entity';
// import { Repository } from 'typeorm';
// import { InjectRedis } from '@nestjs-modules/ioredis';
// import Redis from 'ioredis';
// import { ConfigService } from '@nestjs/config';
// import * as crypto from 'crypto';
// import * as bcrypt from 'bcrypt';
// import { OtpType } from '@/modules/applications/enum/otp-type.enum';
// import {
//   OTP_BCRYPT_ROUNDS,
//   OTP_MAX_SEND_PER_HOUR,
//   OTP_RESEND_COOLDOWN_SEC,
//   OTP_TTL_SECONDS,
// } from '@/modules/applications/constants/application.constants';
// import { TooManyRequestsException } from '@/common/exceptions/too-many-request.exception';
// import { OtpStatus } from '@/modules/applications/enum/otp-status.enum';

// @Injectable()
// export class OtpService {
//   private readonly logger = new Logger(OtpService.name);

//   constructor(
//     @InjectRepository(OtpLogs) private readonly otpLogRepo: Repository<OtpLogs>,
//     @InjectRedis() private readonly redis: Redis,
//     private readonly configService: ConfigService,
//   ) {}

//   // ─────────────────────────────────────────────────────────────
//   // GENERATE & SEND
//   // ─────────────────────────────────────────────────────────────

//   async sendOtp(
//     reference: string,
//     type: OtpType,
//     ipAddress: string,
//   ): Promise<{ message: string; expiresInSeconds: number }> {
//     await this.enforceRateLimits(reference, type);
//     await this.invalidateActiveOpts(reference, type);

//     const otp = this.generateOtp();
//     const otpHash = await bcrypt.hash(otp, OTP_BCRYPT_ROUNDS);
//     const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

//     const log = this.otpLogRepo.create({
//       reference,
//       type,
//       otpHash,
//       expiresAt,
//       ipAddress,
//       status: OtpStatus.PENDING,
//     });

//     await this.otpLogRepo.save(log);

//     // Store plain OTP temporarily in Redis for fast lookup
//     // Key: otp:{type}:{reference}  Value: otpLogId
//     const redisKey = this.buildRedisKey(reference, type);
//     await this.redis.setex(redisKey, OTP_TTL_SECONDS, log.id);

//     await this.dispatchOtp(reference, type, otp);

//     // Set resend cooldown
//     const cooldownKey = this.buildCoolDownKey(reference, type);
//     await this.redis.setex(cooldownKey, OTP_RESEND_COOLDOWN_SEC, '1');

//     this.logger.log(
//       `OTP dispatched → type=${type} ref=${this.maskRef(reference)}`,
//     );

//     return {
//       message: `OTP sent to your ${type === OtpType.MOBILE ? 'mobile number' : type === OtpType.AADHAAR ? 'Aadhaar-linked mobile' : 'email'}`,
//       expiresInSeconds: OTP_TTL_SECONDS,
//     };
//   }

//   async verifyOtp(
//     reference: string,
//     type: OtpType,
//     plainOtp: string,
//     ipAddress,
//   ): Promise<boolean> {
//     const redisKey = this.buildRedisKey(reference, type);
//     const logId = await this.redis.get(redisKey);

//     if (!logId) {
//       throw new BadRequestException(
//         'OTP has expired or was never issued. Please request a new one.',
//       );
//     }
//     const log = await this.otpLogRepo.findOne({ where: { id: logId } });

//     if (!log || log.status !== OtpStatus.PENDING) {
//       throw new BadRequestException('OTP is invalid or already used.');
//     }
//     if (log.isExpired) {
//       await this.markOtpStatus(log, OtpStatus.EXPIRED);
//       throw new BadRequestException(
//         'OTP has expired. Please request a new one.',
//       );
//     }
//     if (log.isMaxAttemptReached) {
//       await this.markOtpStatus(log, OtpStatus.FAILED);
//       await this.redis.del(redisKey);
//       throw new TooManyRequestsException(
//         'Maximum OTP attempts reached. Please request a new OTP.',
//       );
//     }

//     // Increment attempt counter
//     log.attempts += 1;

//     const isMatch = await bcrypt.compare(plainOtp, log.otpHash);
//     if (!isMatch) {
//       await this.otpLogRepo.save(log);
//       const remaining = log.maxAttempts - log.attempts;
//       throw new BadRequestException(
//         `Invalid OTP. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`,
//       );
//     }
//     log.status = OtpStatus.VERIFIED;
//     log.verifiedAt = new Date();
//     await this.otpLogRepo.save(log);

//     // Remove from Redis — single use
//     await this.redis.del(redisKey);
//     return true;
//   }
//   private async markOtpStatus(log: OtpLogs, status: OtpStatus): Promise<void> {
//     log.status = status;
//     await this.otpLogRepo.save(log);
//   }
//   private async dispatchOtp(
//     reference: string,
//     type: OtpType,
//     otp: string,
//   ): Promise<void> {
//     /**
//      * Integrate with your SMS / Aadhaar / Email provider here.
//      *
//      * Mobile  → Twilio / MSG91 / Exotel
//      * Aadhaar → UIDAI sandbox (https://developer.uidai.gov.in/)
//      * Email   → MailService.sendOTPEmail()
//      *
//      * In development the OTP is logged (remove in production!).
//      */
//     if (this.configService.get<string>('NODE_ENV') !== 'production') {
//       this.logger.debug(
//         `[DEV ONLY] OTP for ${type}:${this.maskRef(reference)} -> ${otp}`,
//       );
//     }

//     switch (type) {
//       case OtpType.MOBILE:
//         // await this.smsService.send(reference, `Your OTP is ${otp}. Valid for 10 minutes.`);
//         break;
//       case OtpType.AADHAAR:
//         // await this.uidaiService.sendOtp(reference);
//         break;

//       case OtpType.EMAIL:
//         // await this.mailService.sendOTPEmail(reference, 'Applicant', otp, 10);
//         break;
//     }
//   }
//   private maskRef(reference: string): string {
//     if (reference.length <= 4) return '****';
//     return reference.slice(0, 2) + '****' + reference.slice(-2);
//   }
//   private generateOtp(): string {
//     const buf = crypto.randomBytes(4);
//     const num = buf.readUInt32BE(0) % 1_000_000;
//     return num.toString().padStart(6, '0');
//   }
//   private async invalidateActiveOpts(
//     reference: string,
//     type: OtpType,
//   ): Promise<void> {
//     await this.otpLogRepo.update(
//       { reference, type, status: OtpStatus.PENDING },
//       { status: OtpStatus.EXPIRED },
//     );
//   }
//   private buildRedisKey(reference: string, type: OtpType): string {
//     return `otp:${type}:${reference}`;
//   }
//   private buildCoolDownKey(reference: string, type: OtpType): string {
//     return `otp-cooldown:${type}:${reference}`;
//   }

//   private buildHourlyKey(reference: string, type: OtpType): string {
//     const hour = Math.floor(Date.now() / 3_600_000);
//     return `otp-hourly:${type}:${reference}:${hour}`;
//   }

//   private async enforceRateLimits(
//     reference: string,
//     type: OtpType,
//   ): Promise<void> {
//     const coolDownKey = this.buildCoolDownKey(reference, type);
//     const onCoolDown = await this.redis.get(coolDownKey);
//     if (onCoolDown) {
//       throw new TooManyRequestsException(
//         `Please wait ${OTP_RESEND_COOLDOWN_SEC} seconds before requesting another OTP.`,
//       );
//     }

//     const hourlyKey = this.buildHourlyKey(reference, type);
//     const hourlyCount = await this.redis.incr(hourlyKey);
//     if (hourlyCount === 1) {
//       await this.redis.expire(hourlyKey, 3600);
//     }
//     if (hourlyCount > OTP_MAX_SEND_PER_HOUR) {
//       throw new TooManyRequestsException(
//         'Too many OTP requests. Please try again after an hour.',
//       );
//     }
//   }
// }
