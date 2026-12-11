import { Injectable } from '@nestjs/common';
import { fileTypeFromBuffer } from 'file-type';

export interface DetectedFileType {
  mime: string;
  ext: string;
}

/**
 * Detects a file's real type from its first bytes (magic numbers). Behind a class so
 * tests can stub it and a virus scanner can be added here later.
 */
@Injectable()
export class FileInspector {
  async detect(data: Buffer): Promise<DetectedFileType | null> {
    const result = await fileTypeFromBuffer(data);
    return result ? { mime: result.mime, ext: result.ext } : null;
  }
}
