import { HttpException, HttpStatus } from '@nestjs/common';

export class InvalidOtpException extends HttpException {
  constructor(message = 'Invalid OTP') {
    super(message, HttpStatus.BAD_REQUEST);
  }
}