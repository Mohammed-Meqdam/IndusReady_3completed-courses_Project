import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ErrorResponseDto } from './common/dto/api-response.dto';
import { PaginationMetaDto } from './common/dto/pagination.dto';
import { validationExceptionFactory } from './common/pipes/validation-exception.factory';
import { AppConfig } from './config/configuration';
import { REQUEST_ID_HEADER } from './infrastructure/logger/logger.config';

/**
 * Applies every global HTTP setting. Shared by main.ts and the e2e tests so the
 * tests exercise exactly the same prefix, versioning, validation and security
 * headers as the real server.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService<AppConfig, true>);
  const { apiPrefix, apiVersion, corsOrigins } = config.get('app', { infer: true });

  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: corsOrigins,
    // Needed so the browser sends the httpOnly refresh-token cookie.
    credentials: true,
    // Let frontend code read the request id for bug reports.
    exposedHeaders: [REQUEST_ID_HEADER],
  });

  // Routes become /api/v1/<resource>.
  app.setGlobalPrefix(apiPrefix);
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: apiVersion });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties that have no decorator
      forbidNonWhitelisted: true, // ...and reject the request if any were sent
      transform: true, // turn payloads into DTO class instances (and cast params)
      exceptionFactory: validationExceptionFactory, // -> VALIDATION_FAILED with field details
    }),
  );

  app.enableShutdownHooks();
}

/** The OpenAPI document: served by Swagger UI and exported to the root docs/openapi.json. */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  return SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('IndusReady API')
      .setDescription('Internship and career-readiness platform: REST API (v1)')
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth('refresh_token', { type: 'apiKey', in: 'cookie' }, 'refresh_token')
      .build(),
    { extraModels: [ErrorResponseDto, PaginationMetaDto] },
  );
}

/** Swagger UI at /api/docs. This is the API contract for the frontend. */
export function setupSwagger(app: INestApplication): void {
  const config = app.get(ConfigService<AppConfig, true>);
  const { apiPrefix } = config.get('app', { infer: true });
  const document = buildOpenApiDocument(app);

  SwaggerModule.setup(`${apiPrefix}/docs`, app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}
