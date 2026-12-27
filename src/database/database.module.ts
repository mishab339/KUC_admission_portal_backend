import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.get<string>('database.host'),
        port: configService.get<number>('database.port'),
        username: configService.get<string>('database.username'),
        password: configService.get<string>('database.password'),
        database: configService.get<string>('database.name'),
        entities: [join(__dirname, '..', '**', '*.entity{.ts,.js}').replaceAll('\\', '/')],
        autoLoadEntities:
          configService.get<boolean>('database.autoLoadEntities') ?? true,
        namingStrategy: configService.get('database.namingStrategy'),
        synchronize: configService.get('NODE_ENV') !== 'production' &&
          configService.get<boolean>('database.synchronize') === true,
        migrationsRun: false,
        poolSize: configService.getOrThrow<number>('DB_POOL_SIZE'),
        connectTimeout: configService.getOrThrow<number>('DB_CONNECT_TIMEOUT_MS'),
        extra: { enableKeepAlive: true, queueLimit: 100 },
        logging: false,
      }),
    }),
  ],
  exports:[TypeOrmModule]
})
export class DatabaseModule {}
