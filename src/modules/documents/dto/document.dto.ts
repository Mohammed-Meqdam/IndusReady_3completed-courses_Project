import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { DocumentType, valuesOf } from '@shared/constants';
import { Document } from '../entities/document.entity';

/** Text fields of the multipart upload (the file itself is the `file` part). */
export class UploadDocumentDto {
  @ApiProperty({ enum: valuesOf(DocumentType), example: DocumentType.CV })
  @IsEnum(DocumentType)
  type: DocumentType;
}

/** Swagger-only description of the full multipart body. */
export class UploadDocumentBodyDto extends UploadDocumentDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'The file (see allowed types per document type)',
  })
  file: unknown;
}

export class ReplaceDocumentFileBodyDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'The new file; must be allowed for the document type',
  })
  file: unknown;
}

export class DocumentResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: valuesOf(DocumentType) }) type: DocumentType;
  @ApiProperty({ example: 'cv-2026.pdf' }) originalName: string;
  @ApiProperty({ example: 'application/pdf' }) mimeType: string;
  @ApiProperty({ example: 182044 }) sizeBytes: number;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;

  static from(d: Document): DocumentResponseDto {
    return {
      id: d.id,
      type: d.type,
      originalName: d.originalName,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    };
  }
}
