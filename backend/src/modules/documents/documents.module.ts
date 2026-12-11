import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import type { AppConfig } from '@config/configuration';
import { StudentsModule } from '@modules/students/students.module';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { FileInspector } from './file-inspector';
import { DOCUMENTS_REPOSITORY } from './repositories/documents.repository';
import { InMemoryDocumentsRepository } from './repositories/in-memory-documents.repository';

@Module({
  imports: [
    StudentsModule,
    // No storage/dest: multer keeps the file in memory, so we can check its bytes
    // before anything is written. Safe because the size is capped.
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => ({
        limits: {
          fileSize: config.get('storage', { infer: true }).maxUploadBytes,
          files: 1,
          fields: 5,
        },
      }),
    }),
  ],
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    FileInspector,
    { provide: DOCUMENTS_REPOSITORY, useClass: InMemoryDocumentsRepository },
  ],
  exports: [DocumentsService],
})
export class DocumentsModule {}
