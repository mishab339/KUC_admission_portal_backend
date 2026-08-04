import { Expose } from 'class-transformer';

export class DistrictResponseDto {
  @Expose()
  id!: number;

  @Expose()
  name!: string;
}

export class StateResponseDto {
  @Expose()
  id!: number;

  @Expose()
  name!: string;
}
