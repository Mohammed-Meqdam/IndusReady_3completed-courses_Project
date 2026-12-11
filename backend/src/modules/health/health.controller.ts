import { Controller, Get, Header, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthCheckService } from '@nestjs/terminus';
import { ApiEnvelopeResponse, ApiErrorResponses, Public } from '@common/decorators';
import { HealthResponseDto } from './dto/health-response.dto';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthCheckService) {}

  /**
   * Indicators (database, disk, ...) are added to the array as they come online;
   * terminus then fails the check automatically when one of them is down.
   * Not using terminus' @HealthCheck(): it overrides the Swagger schema with a
   * shape this endpoint doesn't return.
   */
  @Get()
  @Header('Cache-Control', 'no-cache, no-store, must-revalidate')
  @ApiOperation({ summary: 'Liveness check (load balancers, uptime monitors, frontend)' })
  @ApiEnvelopeResponse(HealthResponseDto, { status: HttpStatus.OK })
  @ApiErrorResponses('SERVICE_UNAVAILABLE')
  async check(): Promise<HealthResponseDto> {
    const result = await this.health.check([]);
    return {
      status: result.status,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
