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
        entities: [join(__dirname, '..', '**', '*.entity{.ts,.js}')],
        autoLoadEntities:
          configService.get<boolean>('database.autoLoadEntities') ?? true,
        namingStrategy: configService.get('database.namingStrategy'),
        synchronize: process.env.NODE_ENV !== 'production',
        logging: false,
      }),
    }),
  ],
  exports:[TypeOrmModule]
})
export class DatabaseModule {}
