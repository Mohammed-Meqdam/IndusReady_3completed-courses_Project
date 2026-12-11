import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LocalStorageDriver } from './local-storage.driver';

describe('LocalStorageDriver', () => {
  let dir: string;
  let storage: LocalStorageDriver;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'indusready-storage-'));
    storage = new LocalStorageDriver(dir);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('saves under a random name and reads it back', async () => {
    const saved = await storage.save(Buffer.from('hello'), {
      extension: 'pdf',
      folder: 'documents',
    });

    expect(saved.key).toMatch(/^documents\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.pdf$/);
    expect(saved.size).toBe(5);
    expect((await storage.read(saved.key)).toString()).toBe('hello');
    await expect(storage.exists(saved.key)).resolves.toBe(true);
  });

  it('deletes idempotently', async () => {
    const { key } = await storage.save(Buffer.from('x'), { extension: 'png' });
    await storage.delete(key);
    await expect(storage.exists(key)).resolves.toBe(false);
    await expect(storage.delete(key)).resolves.toBeUndefined();
  });

  it.each(['../secret.txt', '../../etc/passwd', '/etc/passwd', 'documents/../../x'])(
    'refuses path traversal: %s',
    async (key) => {
      await expect(storage.read(key)).rejects.toThrow(/outside the storage root/);
    },
  );

  it('refuses unsafe extensions and folders', async () => {
    await expect(storage.save(Buffer.from('x'), { extension: 'pdf/../../x' })).rejects.toThrow();
    await expect(
      storage.save(Buffer.from('x'), { extension: 'pdf', folder: '../up' }),
    ).rejects.toThrow();
  });
});
