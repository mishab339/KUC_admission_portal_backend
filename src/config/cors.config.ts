import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { ConfigService } from '@nestjs/config';

export function originAllowed(origin: string | undefined, origins: string) {
  return !origin || origins.split(',').some(value => value.trim() === origin);
}

export function getCorsConfig(configService: ConfigService): CorsOptions {
  const origins = configService.get<string>('CORS_ORIGINS', '');
  const isProduction = configService.get<string>('NODE_ENV') === 'production';

  if (isProduction && !origins.trim()) {
    throw new Error('CORS_ORIGINS must be configured in production');
  }

  return {
    origin: (origin, callback) => callback(null, originAllowed(origin, origins)),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    credentials: false,
    optionsSuccessStatus: 204,
  };
}
