import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsBoolean } from 'class-validator';

export class SpotAdmissionWindowDto {
  @IsISO8601({ strict: true })
  @ApiProperty({ format: 'date-time', example: '2026-08-12T09:00:00+05:30' })
  startsAt!: string;

  @IsISO8601({ strict: true })
  @ApiProperty({ format: 'date-time', example: '2026-08-12T12:00:00+05:30' })
  endsAt!: string;
}

export class SpotAttendanceDto {
  @ApiProperty({
    example: true,
    description: 'Set false to correct attendance before closing.',
  })
  @IsBoolean()
  present!: boolean;
}
