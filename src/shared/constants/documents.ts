import { DocumentType } from './statuses';

/**
 * File types accepted per document type (shared with the frontend's `accept=` attribute).
 * The server checks the file's real content (magic bytes), not just the declared MIME type.
 */
export const DOCUMENT_ALLOWED_MIME_TYPES: Readonly<Record<DocumentType, readonly string[]>> = {
  CV: [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  CERTIFICATE: ['application/pdf', 'image/png', 'image/jpeg'],
  SUPPORTING: [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  PROFILE_PHOTO: ['image/png', 'image/jpeg', 'image/webp'],
};

/** A student can keep at most this many documents (all types together). */
export const MAX_DOCUMENTS_PER_STUDENT = 20;
