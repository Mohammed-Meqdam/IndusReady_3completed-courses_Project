/**
 * Writes the OpenAPI document to docs/openapi.json at the repository root (shared with the
 * frontend) without starting the server
 * (`npm run openapi:export`). Re-run it after changing any endpoint or DTO, and
 * commit the result: it is the frontend's contract.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { buildOpenApiDocument, configureApp } from './app.setup';

// The document doesn't depend on secrets, but config validation requires them.
// Placeholders are used only when nothing is set; nothing is signed with them.
const placeholders: Record<string, string> = {
  JWT_ACCESS_SECRET: 'openapi-export-placeholder-access',
  JWT_REFRESH_SECRET: 'openapi-export-placeholder-refresh',
  LOG_LEVEL: 'silent',
};
for (const [key, value] of Object.entries(placeholders)) process.env[key] ??= value;

async function exportOpenApi(): Promise<void> {
  // No init() and no listen(): routes are scanned, but nothing is seeded or served.
  const app = await NestFactory.create(AppModule, { logger: false });
  configureApp(app);
  const document = buildOpenApiDocument(app);
  const target = path.resolve(__dirname, '..', '..', 'docs', 'openapi.json');
  writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
  await app.close();
  console.log(`OpenAPI spec written to ${path.relative(process.cwd(), target)}`);
}

void exportOpenApi();
