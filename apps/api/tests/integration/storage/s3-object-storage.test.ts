import { buffer } from 'node:stream/consumers';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { S3ObjectStorage } from '../../../src/modules/storage/s3-object-storage.adapter.js';

// S3-compatible adapter (T030) against the run's MinIO container.

const config = inject('objectStorage');
const storage = new S3ObjectStorage(config);

afterAll(() => {
  storage.close();
});

describe('S3ObjectStorage', () => {
  it('stores, reads, and deletes an object', async () => {
    const key = `tests/${crypto.randomUUID()}.png`;
    const body = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    await storage.put(key, body, 'image/png');

    const stored = await storage.get(key);
    expect(stored?.contentType).toBe('image/png');
    expect(stored?.contentLength).toBe(body.length);
    expect(stored ? await buffer(stored.body) : null).toEqual(body);

    await storage.delete(key);
    await expect(storage.get(key)).resolves.toBeNull();
  });

  it('returns null for a missing object and deletes it without error', async () => {
    await expect(storage.get('tests/missing.png')).resolves.toBeNull();
    await expect(storage.delete('tests/missing.png')).resolves.toBeUndefined();
  });

  it('is ready when the bucket exists, and not when it does not', async () => {
    await expect(storage.checkReady()).resolves.toBeUndefined();
    const wrongBucket = new S3ObjectStorage({ ...config, bucket: 'no-such-bucket' });
    try {
      await expect(wrongBucket.checkReady()).rejects.toThrow(/not ready/);
    } finally {
      wrongBucket.close();
    }
  });

  it('never makes objects public', async () => {
    const key = `tests/${crypto.randomUUID()}.png`;
    await storage.put(key, Buffer.from('private'), 'image/png');
    const anonymous = await fetch(`${config.endpoint}/${config.bucket}/${key}`);
    expect(anonymous.status).toBe(403);
    await storage.delete(key);
  });
});
