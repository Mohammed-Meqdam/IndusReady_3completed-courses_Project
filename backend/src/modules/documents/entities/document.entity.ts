import { DocumentType } from '@shared/constants';
import { BaseEntity } from '@shared/interfaces';

export interface Document extends BaseEntity {
  studentUserId: string;
  type: DocumentType;
  /** The uploader's file name, cleaned for display/download only; never used as a storage path. */
  originalName: string;
  /** The detected (verified) MIME type. */
  mimeType: string;
  sizeBytes: number;
  /** Opaque key from the storage service. Never sent to clients. */
  storageKey: string;
}
