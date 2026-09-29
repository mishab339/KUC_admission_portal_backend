import { Module } from '@nestjs/common';
import { LocationController } from '@/modules/location/location.controller';
import { LocationService } from '@/modules/location/location.service';
import { State } from '@/modules/location/entities/state.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { District } from '@/modules/location/entities/district.entity';

@Module({
  imports: [TypeOrmModule.forFeature([District,State])],
  controllers: [LocationController],
  providers: [LocationService],
  exports: [LocationService],
})
export class MasterDataModule {}
