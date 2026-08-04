import { Module } from '@nestjs/common';
import { LocationController } from './location.controller';
import { LocationService } from './location.service';
import { State } from './entities/state.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { District } from './entities/district.entity';

@Module({
  imports: [TypeOrmModule.forFeature([District,State])],
  controllers: [LocationController],
  providers: [LocationService],
  exports: [LocationService],
})
export class MasterDataModule {}
