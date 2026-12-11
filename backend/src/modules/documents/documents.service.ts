import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { Readable } from 'node:stream';
import { AppError } from '@common/errors';
import { STORAGE_SERVICE, type StorageService } from '@infrastructure/storage/storage.interface';
import { StudentAccessService } from '@modules/students/student-access.service';
import {
  DOCUMENT_ALLOWED_MIME_TYPES,
  DocumentType,
  MAX_DOCUMENTS_PER_STUDENT,
} from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import { DocumentResponseDto } from './dto/document.dto';
import { Document } from './entities/document.entity';
import { FileInspector } from './file-inspector';
import { DOCUMENT_USAGE_CHECKER, type DocumentUsageChecker } from './policies/document-usage';
import {
  DOCUMENTS_REPOSITORY,
  type DocumentsRepository,
} from './repositories/documents.repository';

/** What the service needs from an uploaded file (kept free of Express/multer types). */
export interface UploadedFileInput {
  buffer: Buffer;
  originalName: string;
  /** MIME type the client declared; checked against the detected one. */
  declaredMimeType: string;
}

export interface DocumentDownload {
  stream: Readable;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
}

const STORAGE_FOLDER = 'documents';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    @Inject(DOCUMENTS_REPOSITORY) private readonly documents: DocumentsRepository,
    @Inject(STORAGE_SERVICE) private readonly storage: StorageService,
    private readonly access: StudentAccessService,
    private readonly inspector: FileInspector,
    @Optional()
    @Inject(DOCUMENT_USAGE_CHECKER)
    private readonly usage?: DocumentUsageChecker,
  ) {}

  async upload(
    student: AuthUser,
    type: DocumentType,
    file: UploadedFileInput | undefined,
  ): Promise<DocumentResponseDto> {
    const detected = await this.validate(type, file);
    if ((await this.documents.countByStudent(student.id)) >= MAX_DOCUMENTS_PER_STUDENT) {
      throw new AppError(
        'BUSINESS_RULE_VIOLATION',
        `You can keep at most ${MAX_DOCUMENTS_PER_STUDENT} documents; delete one first`,
      );
    }

    const stored = await this.storage.save(file!.buffer, {
      extension: detected.ext,
      folder: STORAGE_FOLDER,
    });
    try {
      const doc = await this.documents.create({
        studentUserId: student.id,
        type,
        originalName: cleanFileName(file!.originalName, detected.ext),
        mimeType: detected.mime,
        sizeBytes: stored.size,
        storageKey: stored.key,
      });
      return DocumentResponseDto.from(doc);
    } catch (err) {
      await this.removeFile(stored.key); // no orphan files when the record can't be saved
      throw err;
    }
  }

  async listMine(student: AuthUser): Promise<DocumentResponseDto[]> {
    const docs = await this.documents.listByStudent(student.id);
    return docs.map((d) => DocumentResponseDto.from(d));
  }

  /**
   * Same file type rules as upload. A CV is never overwritten: applications are locked
   * to the exact CV they were submitted with, so "replacing" a CV uploads a NEW CV
   * document (new id) and leaves the old one as it was. Other types keep their id.
   */
  async replaceFile(
    student: AuthUser,
    id: string,
    file: UploadedFileInput | undefined,
  ): Promise<DocumentResponseDto> {
    const doc = await this.requireOwn(student, id);
    if (doc.type === DocumentType.CV) return this.upload(student, DocumentType.CV, file);
    const detected = await this.validate(doc.type, file);

    const stored = await this.storage.save(file!.buffer, {
      extension: detected.ext,
      folder: STORAGE_FOLDER,
    });
    let updated: Document | null;
    try {
      updated = await this.documents.update(id, {
        originalName: cleanFileName(file!.originalName, detected.ext),
        mimeType: detected.mime,
        sizeBytes: stored.size,
        storageKey: stored.key,
      });
    } catch (err) {
      await this.removeFile(stored.key);
      throw err;
    }
    // The old file goes only after the record points at the new one.
    await this.removeFile(doc.storageKey);
    return DocumentResponseDto.from(updated!);
  }

  /** A CV attached to an active application can't be deleted (the company may still need it). */
  async delete(student: AuthUser, id: string): Promise<void> {
    const doc = await this.requireOwn(student, id);
    if (doc.type === DocumentType.CV && (await this.usage?.isCvInActiveUse(id))) {
      throw new AppError('DOCUMENT_IN_USE');
    }
    await this.documents.delete(id);
    await this.removeFile(doc.storageKey);
  }

  /**
   * BR-07: the owner, or an approved company the student shares with (visibility setting
   * or an application). Anyone else gets 404, so document ids can't be probed.
   */
  async download(viewer: AuthUser, id: string): Promise<DocumentDownload> {
    const doc = await this.documents.findById(id);
    if (!doc || !(await this.access.canViewDocuments(viewer, doc.studentUserId))) {
      throw AppError.notFound('Document');
    }
    return this.open(doc);
  }

  private async open(doc: Document): Promise<DocumentDownload> {
    let stream: Readable;
    try {
      stream = await this.storage.createReadStream(doc.storageKey);
    } catch (err) {
      // The record exists but the file is gone: a server-side problem, not the caller's.
      this.logger.error({ documentId: doc.id, err }, 'Stored file missing for document');
      throw new AppError('INTERNAL_ERROR');
    }
    return { stream, mimeType: doc.mimeType, fileName: doc.originalName, sizeBytes: doc.sizeBytes };
  }

  // --- For the applications module ----------------------------------------------------------

  /** The CV a student attaches to an application must be their own document of type CV. */
  async requireOwnCv(studentUserId: string, documentId: string): Promise<void> {
    const doc = await this.documents.findById(documentId);
    if (doc?.studentUserId !== studentUserId || doc.type !== DocumentType.CV) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'cvDocumentId', message: 'cvDocumentId must be one of your CV documents' },
      ]);
    }
  }

  /**
   * Opens a CV attached to an application. The applications module has already checked
   * that the caller manages that application, so no viewer check here.
   */
  async openApplicationCv(studentUserId: string, documentId: string): Promise<DocumentDownload> {
    const doc = await this.documents.findById(documentId);
    if (doc?.studentUserId !== studentUserId) throw AppError.notFound('CV'); // deleted since
    return this.open(doc);
  }

  // --- Helpers ---------------------------------------------------------------------------

  private async requireOwn(student: AuthUser, id: string): Promise<Document> {
    const doc = await this.documents.findById(id);
    if (!doc || doc.studentUserId !== student.id) throw AppError.notFound('Document');
    return doc;
  }

  /**
   * Trust the bytes, not the client: the detected type must be allowed for the document
   * type AND match what the client declared (a renamed .exe fails both ways).
   */
  private async validate(type: DocumentType, file: UploadedFileInput | undefined) {
    if (!file?.buffer.length) {
      throw new AppError('VALIDATION_FAILED', undefined, [
        { field: 'file', message: 'A non-empty file is required' },
      ]);
    }
    const allowed = DOCUMENT_ALLOWED_MIME_TYPES[type];
    const detected = await this.inspector.detect(file.buffer);
    if (
      !detected ||
      !allowed.includes(detected.mime) ||
      detected.mime !== normalizeMime(file.declaredMimeType)
    ) {
      throw new AppError(
        'FILE_TYPE_NOT_ALLOWED',
        `Allowed types for ${type}: ${allowed.join(', ')}`,
      );
    }
    return detected;
  }

  private async removeFile(key: string): Promise<void> {
    try {
      await this.storage.delete(key);
    } catch (err) {
      // Never fail the request over cleanup; an orphan file is harmless and can be swept later.
      this.logger.warn({ key, err }, 'Could not delete stored file');
    }
  }
}

/** Browsers send image/jpg or add parameters now and then. */
function normalizeMime(mime: string): string {
  const base = mime.split(';')[0].trim().toLowerCase();
  return base === 'image/jpg' ? 'image/jpeg' : base;
}

/**
 * Keeps the uploader's name for display only: strips any path, control and quote
 * characters, caps the length and makes the extension match the real type.
 */
export function cleanFileName(name: string, ext: string): string {
  const base = (name.split(/[\\/]/).pop() ?? '')
    // eslint-disable-next-line no-control-regex -- removing control characters is the point
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '')
    .replace(/\.[^.]*$/, '')
    .trim()
    .slice(0, 150);
  return `${base || 'document'}.${ext}`;
}
