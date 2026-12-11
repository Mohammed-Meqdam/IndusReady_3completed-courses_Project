import type { Readable } from 'node:stream';

/** Injection token. Services depend on StorageService, never on a concrete driver. */
export const STORAGE_SERVICE = Symbol('STORAGE_SERVICE');

export interface StoredFile {
  /** Opaque key to save in the database (e.g. Document.storageKey). Not a public URL. */
  key: string;
  size: number;
}

export interface SaveFileOptions {
  /** Extension WITHOUT dot, taken from the verified file type (never from the user's file name). */
  extension: string;
  /** Logical folder, e.g. 'documents'. */
  folder?: string;
}

/**
 * File storage port. Drivers: local disk now (LocalStorageDriver), S3-compatible later.
 * Files are always served through an authenticated endpoint that checks access
 * (BR-07); storage itself never exposes public URLs.
 */
export interface StorageService {
  save(data: Buffer, options: SaveFileOptions): Promise<StoredFile>;
  read(key: string): Promise<Buffer>;
  createReadStream(key: string): Promise<Readable>;
  exists(key: string): Promise<boolean>;
  /** Deleting a missing file is not an error (idempotent). */
  delete(key: string): Promise<void>;
}
