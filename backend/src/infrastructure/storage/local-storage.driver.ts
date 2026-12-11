import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { SaveFileOptions, StorageService, StoredFile } from './storage.interface';

const SAFE_SEGMENT = /^[a-z0-9-]+$/;
const SAFE_EXTENSION = /^[a-z0-9]{1,10}$/;

/**
 * Stores files under UPLOAD_DIR as `<folder>/<yyyy>/<mm>/<uuid>.<ext>`.
 * - Random names: user-supplied file names never touch the file system.
 * - Every key is resolved and checked to stay inside the root (no ../ path traversal).
 * - UPLOAD_DIR is never served statically.
 */
export class LocalStorageDriver implements StorageService {
  private readonly root: string;

  constructor(uploadDir: string) {
    this.root = path.resolve(uploadDir);
  }

  async save(data: Buffer, { extension, folder = 'files' }: SaveFileOptions): Promise<StoredFile> {
    const ext = extension.toLowerCase();
    if (!SAFE_EXTENSION.test(ext)) throw new Error(`Unsafe file extension: ${extension}`);
    if (!SAFE_SEGMENT.test(folder)) throw new Error(`Unsafe storage folder: ${folder}`);

    const now = new Date();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const key = [folder, String(now.getUTCFullYear()), month, `${randomUUID()}.${ext}`].join('/');

    const fullPath = this.resolve(key);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, data, { flag: 'wx' }); // wx: never overwrite an existing file
    return { key, size: data.length };
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.resolve(key));
  }

  async createReadStream(key: string): Promise<Readable> {
    const fullPath = this.resolve(key);
    await access(fullPath); // fail early with ENOENT instead of a broken stream
    return createReadStream(fullPath);
  }

  async exists(key: string): Promise<boolean> {
    try {
      await access(this.resolve(key));
      return true;
    } catch {
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true });
  }

  /** Maps a key to an absolute path, refusing anything that escapes the root. */
  private resolve(key: string): string {
    const fullPath = path.resolve(this.root, key);
    if (!fullPath.startsWith(this.root + path.sep)) {
      throw new Error('Storage key resolves outside the storage root');
    }
    return fullPath;
  }
}
