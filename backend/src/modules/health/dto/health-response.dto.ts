import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 'ok' })
  status: string;

  @ApiProperty({ example: 42, description: 'Process uptime in seconds' })
  uptime: number;

  @ApiProperty({ example: '2026-12-11T10:00:00.000Z', description: 'ISO 8601 UTC' })
  timestamp: string;
}
