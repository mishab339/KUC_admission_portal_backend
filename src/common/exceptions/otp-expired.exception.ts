import { HttpException, HttpStatus } from '@nestjs/common';

export class OtpExpiredException extends HttpException {
  constructor(message = 'OTP has expired') {
    super(message, HttpStatus.BAD_REQUEST);
  }
}