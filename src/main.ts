import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as compression from 'compression';
import * as crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
    
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: [`'self'`],
          // Allow Swagger to execute its own inline scripts
          scriptSrc: [`'self'`, `'unsafe-inline'`, 'https://cdn.jsdelivr.net'],
          // Allow Swagger to use its internal styling
          styleSrc: [`'self'`, `'unsafe-inline'`, 'https://cdn.jsdelivr.net'],
          imgSrc: [`'self'`, 'data:', 'https://validator.swagger.io'],
          connectSrc: [`'self'`],
        },
      },
    }),
  );

  app.use(compression());
  app.setGlobalPrefix(configService.get('APP-PREFIX') || 'api/v1');
  app.enableCors({
    origin: configService.get('FRONTEND_URL'),
    Credential: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('University Admission Portal API')
    .setDescription(
      'The core API documentation for UG, PG, B.Ed and Department Admission, Merit Ranking, and Allotment.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('College', 'college details under KANNUR UNIVERSITY')
    .addTag('Courses', 'Courses offered by each colleges')
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, documentFactory);

  const port = configService.get('PORT') ?? 3000;
  await app.listen(port);

  console.log(`🚀 Application is running on: http://localhost:${port}`);
  console.log(`📚 API Documentation: http://localhost:${port}/api/docs`);
}
bootstrap();
