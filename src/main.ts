import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { configureApp, setupSwagger } from './app.setup';
import { AppConfig } from './config/configuration';

async function bootstrap(): Promise<void> {
  // bufferLogs: hold startup logs until the pino logger is attached, so all logs share one format.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

  configureApp(app);
  setupSwagger(app);

  const { port, apiPrefix } = app.get(ConfigService<AppConfig, true>).get('app', { infer: true });
  await app.listen(port);

  const logger = app.get(Logger);
  logger.log(`API ready at http://localhost:${port}/${apiPrefix}/v1`, 'Bootstrap');
  logger.log(`Swagger docs at http://localhost:${port}/${apiPrefix}/docs`, 'Bootstrap');
}

void bootstrap();
