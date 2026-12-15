import { WorkersModule } from '@/infrastructure/workers/workers.module';
import { NestFactory } from '@nestjs/core';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(
    WorkersModule,
  );

  app.enableShutdownHooks();

  console.log('Background workers started successfully');
}

bootstrap();