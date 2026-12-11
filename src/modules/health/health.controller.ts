import { Controller, Get, Header } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { HealthCheckService } from '@nestjs/terminus';
import { HealthResponseDto } from './dto/health-response.dto';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthCheckService) {}

  /**
   * Liveness check for load balancers, uptime monitors and the frontend.
   * Indicators (database, disk, ...) are added to the array as they come online;
   * terminus then answers 503 automatically when one of them is down.
   */
  @Get()
  // Not using terminus' @HealthCheck(): it overrides the Swagger schema with a shape this endpoint doesn't return.
  @Header('Cache-Control', 'no-cache, no-store, must-revalidate')
  @ApiOkResponse({ type: HealthResponseDto })
  @ApiServiceUnavailableResponse({ description: 'One or more dependencies are down' })
  async check(): Promise<HealthResponseDto> {
    const result = await this.health.check([]);
    return {
      status: result.status,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
