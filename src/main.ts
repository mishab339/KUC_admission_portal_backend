import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from '@/app.module';
import { ConsoleLogger, Logger, ValidationPipe } from '@nestjs/common';
import compression from 'compression';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { setupSwagger } from '@/swagger/swagger.setup';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { useContainer } from 'class-validator';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({
      prefix: 'KU ADMISSION',
    }),
  });

  const configService = app.get(ConfigService);
  const isProduction = process.env.NODE_ENV === 'production';

  // Bind class-validator to the NestJS container
  useContainer(app.select(AppModule), { fallbackOnErrors: true });

  // // Global JWT Authentication Guard
  // const reflector = app.get(Reflector);
  // app.useGlobalGuards(new JwtAuthGuard(reflector));

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // defaultSrc: [`'self'`],
          // // Allow Swagger to execute its own inline scripts
          // scriptSrc: [`'self'`, `'unsafe-inline'`, 'https://cdn.jsdelivr.net'],
          // // Allow Swagger to use its internal styling
          // styleSrc: [`'self'`, `'unsafe-inline'`, 'https://cdn.jsdelivr.net'],
          // imgSrc: [`'self'`, 'data:', 'https://validator.swagger.io'],
          // connectSrc: [`'self'`],
        },
      },
    }),
  );

  app.use(compression());

  // Global prefix
  app.setGlobalPrefix(configService.get('APP-PREFIX') || 'api/v1');

  // CORS
  app.enableCors({
    origin: configService.get('FRONTEND_URL'),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-tenant-Id',
      'X-Correlation-Id',
    ],
    credentials: true,
  });

  //   // Global filters
  // app.useGlobalFilters(new HttpExceptionFilter());

  // // Global interceptors
  // app.useGlobalInterceptors(new TransformInterceptor());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // transformOptions: {
      //   enableImplicitConversion: true,

      // },
      disableErrorMessages: isProduction, // Hide validation details in production
    }),
  );

  setupSwagger(app, configService);

  const port = configService.get('PORT') ?? 3000;
  console.log(port);
  await app.listen(port);

  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
}
bootstrap();
