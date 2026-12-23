import { IsISO8601, IsBoolean } from 'class-validator';

export class SpotAdmissionWindowDto {
  @IsISO8601({ strict: true })
  startsAt!: string;

  @IsISO8601({ strict: true })
  endsAt!: string;
}

export class SpotAttendanceDto {
  @IsBoolean() present!: boolean;
}
