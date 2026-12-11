import { Readable } from 'node:stream';
import { AppError } from '@common/errors';
import { InMemoryDatabase } from '@infrastructure/database/in-memory/in-memory-database';
import {
  SaveFileOptions,
  StorageService,
  StoredFile,
} from '@infrastructure/storage/storage.interface';
import { StudentAccessService } from '@modules/students/student-access.service';
import { AccountStatus, DocumentType, MAX_DOCUMENTS_PER_STUDENT, Role } from '@shared/constants';
import { AuthUser } from '@shared/interfaces';
import { cleanFileName, DocumentsService, UploadedFileInput } from './documents.service';
import { FileInspector } from './file-inspector';
import { InMemoryDocumentsRepository } from './repositories/in-memory-documents.repository';

const user = (id: string, role: Role): AuthUser => ({
  id,
  email: `${id}@x.test`,
  role,
  status: AccountStatus.ACTIVE,
});
const STUDENT = user('student-1', Role.STUDENT);
const OTHER = user('student-2', Role.STUDENT);
const COMPANY = user('company-1', Role.COMPANY);

// Smallest real files: the inspector reads their magic bytes.
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const EXE = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200)]);

const pdf = (name = 'My CV.pdf'): UploadedFileInput => ({
  buffer: PDF,
  originalName: name,
  declaredMimeType: 'application/pdf',
});

class FakeStorage implements StorageService {
  files = new Map<string, Buffer>();
  private n = 0;
  save(data: Buffer, { extension, folder = 'files' }: SaveFileOptions): Promise<StoredFile> {
    const key = `${folder}/${++this.n}.${extension}`;
    this.files.set(key, data);
    return Promise.resolve({ key, size: data.length });
  }
  read(key: string) {
    return Promise.resolve(this.files.get(key)!);
  }
  createReadStream(key: string) {
    const data = this.files.get(key);
    return data ? Promise.resolve(Readable.from(data)) : Promise.reject(new Error('ENOENT'));
  }
  exists(key: string) {
    return Promise.resolve(this.files.has(key));
  }
  delete(key: string) {
    this.files.delete(key);
    return Promise.resolve();
  }
}

function setup() {
  const storage = new FakeStorage();
  // CVs listed here count as attached to an active application.
  const inUse = new Set<string>();
  // Only the owner and COMPANY may view in these tests; the real rules are tested in students.
  const access = {
    canViewDocuments: (viewer: AuthUser, owner: string) =>
      Promise.resolve(viewer.id === owner || viewer.id === COMPANY.id),
  } as unknown as StudentAccessService;
  const service = new DocumentsService(
    new InMemoryDocumentsRepository(new InMemoryDatabase()),
    storage,
    access,
    new FileInspector(),
    { isCvInActiveUse: (id: string) => Promise.resolve(inUse.has(id)) },
  );
  return { service, storage, inUse };
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: unknown) => (e instanceof AppError ? e.code : 'other'),
  );

describe('DocumentsService', () => {
  it('uploads a valid file, stores it and lists it without the storage key', async () => {
    const { service, storage } = setup();
    const doc = await service.upload(STUDENT, DocumentType.CV, pdf());
    expect(doc).toMatchObject({
      type: 'CV',
      mimeType: 'application/pdf',
      originalName: 'My CV.pdf',
      sizeBytes: PDF.length,
    });
    expect(doc).not.toHaveProperty('storageKey');
    expect(storage.files.size).toBe(1);
    expect(await service.listMine(STUDENT)).toHaveLength(1);
    expect(await service.listMine(OTHER)).toHaveLength(0);
  });

  it.each([
    ['content not allowed for the type', DocumentType.PROFILE_PHOTO, pdf()],
    [
      'executable renamed to .pdf',
      DocumentType.CV,
      { buffer: EXE, originalName: 'cv.pdf', declaredMimeType: 'application/pdf' },
    ],
    [
      'declared type differs from content',
      DocumentType.CERTIFICATE,
      { buffer: PNG, originalName: 'c.pdf', declaredMimeType: 'application/pdf' },
    ],
  ])('rejects %s with FILE_TYPE_NOT_ALLOWED and stores nothing', async (_label, type, file) => {
    const { service, storage } = setup();
    expect(await code(service.upload(STUDENT, type, file))).toBe('FILE_TYPE_NOT_ALLOWED');
    expect(storage.files.size).toBe(0);
  });

  it('accepts an image whose declared type matches its bytes', async () => {
    const { service } = setup();
    const png = { buffer: PNG, originalName: 'me.png', declaredMimeType: 'image/png' };
    expect((await service.upload(STUDENT, DocumentType.PROFILE_PHOTO, png)).mimeType).toBe(
      'image/png',
    );
  });

  it('requires a non-empty file', async () => {
    const { service } = setup();
    expect(await code(service.upload(STUDENT, DocumentType.CV, undefined))).toBe(
      'VALIDATION_FAILED',
    );
    expect(
      await code(service.upload(STUDENT, DocumentType.CV, { ...pdf(), buffer: Buffer.alloc(0) })),
    ).toBe('VALIDATION_FAILED');
  });

  it(`caps a student at ${MAX_DOCUMENTS_PER_STUDENT} documents`, async () => {
    const { service } = setup();
    for (let i = 0; i < MAX_DOCUMENTS_PER_STUDENT; i++)
      await service.upload(STUDENT, DocumentType.SUPPORTING, pdf());
    expect(await code(service.upload(STUDENT, DocumentType.SUPPORTING, pdf()))).toBe(
      'BUSINESS_RULE_VIOLATION',
    );
  });

  it('replaces the file in place and removes the old one', async () => {
    const { service, storage } = setup();
    const doc = await service.upload(STUDENT, DocumentType.CERTIFICATE, pdf());
    const replaced = await service.replaceFile(STUDENT, doc.id, {
      buffer: PNG,
      originalName: 'cert.png',
      declaredMimeType: 'image/png',
    });
    expect(replaced).toMatchObject({
      id: doc.id,
      type: 'CERTIFICATE',
      mimeType: 'image/png',
      originalName: 'cert.png',
    });
    expect([...storage.files.keys()]).toEqual(['documents/2.png']);
    // the type's rules still apply on replace
    expect(
      await code(
        service.replaceFile(STUDENT, doc.id, {
          buffer: EXE,
          originalName: 'x',
          declaredMimeType: 'image/png',
        }),
      ),
    ).toBe('FILE_TYPE_NOT_ALLOWED');
  });

  it("hides other students' documents (404) for replace, delete and download", async () => {
    const { service, storage } = setup();
    const doc = await service.upload(STUDENT, DocumentType.CV, pdf());
    expect(await code(service.replaceFile(OTHER, doc.id, pdf()))).toBe('NOT_FOUND');
    expect(await code(service.delete(OTHER, doc.id))).toBe('NOT_FOUND');
    expect(await code(service.download(OTHER, doc.id))).toBe('NOT_FOUND');
    expect(storage.files.size).toBe(1);
  });

  it('streams the file to allowed viewers', async () => {
    const { service } = setup();
    const doc = await service.upload(STUDENT, DocumentType.CV, pdf());
    const dl = await service.download(COMPANY, doc.id);
    expect(dl).toMatchObject({ mimeType: 'application/pdf', fileName: 'My CV.pdf' });
    const chunks: Buffer[] = [];
    for await (const chunk of dl.stream) chunks.push(chunk as Buffer);
    expect(Buffer.concat(chunks).equals(PDF)).toBe(true);
  });

  it('never overwrites a CV: replacing one creates a new document and keeps the old', async () => {
    const { service, storage } = setup();
    const original = await service.upload(STUDENT, DocumentType.CV, pdf('old-cv.pdf'));
    const replaced = await service.replaceFile(STUDENT, original.id, pdf('new-cv.pdf'));
    expect(replaced.id).not.toBe(original.id);
    expect(replaced).toMatchObject({ type: 'CV', originalName: 'new-cv.pdf' });
    const mine = await service.listMine(STUDENT);
    expect(mine.map((d) => d.originalName).sort()).toEqual(['new-cv.pdf', 'old-cv.pdf']);
    expect(storage.files.size).toBe(2);
  });

  it('refuses to delete a CV attached to an active application (DOCUMENT_IN_USE)', async () => {
    const { service, inUse } = setup();
    const cv = await service.upload(STUDENT, DocumentType.CV, pdf());
    inUse.add(cv.id);
    expect(await code(service.delete(STUDENT, cv.id))).toBe('DOCUMENT_IN_USE');
    inUse.delete(cv.id); // e.g. the application was withdrawn
    expect(await code(service.delete(STUDENT, cv.id))).toBe('resolved');
  });

  it('deletes the record and the file', async () => {
    const { service, storage } = setup();
    const doc = await service.upload(STUDENT, DocumentType.CV, pdf());
    await service.delete(STUDENT, doc.id);
    expect(await service.listMine(STUDENT)).toHaveLength(0);
    expect(storage.files.size).toBe(0);
  });
});

describe('cleanFileName', () => {
  it.each([
    ['../../etc/passwd', 'pdf', 'passwd.pdf'],
    ['C:\\Users\\me\\cv.final.PDF', 'pdf', 'cv.final.pdf'],
    ['evil".exe', 'png', 'evil.png'],
    ['', 'pdf', 'document.pdf'],
    ['سيرة ذاتية.docx', 'docx', 'سيرة ذاتية.docx'],
  ])('%s -> %s', (input, ext, expected) => {
    expect(cleanFileName(input, ext)).toBe(expected);
  });
});
