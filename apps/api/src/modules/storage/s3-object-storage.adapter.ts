import { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import type { ObjectStorage, StoredObject } from './object-storage.port.js';

export interface S3ObjectStorageOptions {
  readonly endpoint: string;
  readonly region: string;
  readonly bucket: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  /** Path-style URLs (`endpoint/bucket/key`), needed by MinIO. */
  readonly forcePathStyle: boolean;
}

/** Bounded so a stalled storage service cannot hang a request or the health check. */
const REQUEST_TIMEOUT_MS = 5_000;

/**
 * `ObjectStorage` on any S3-compatible service (MinIO locally). The bucket stays private:
 * objects are never given public URLs and are served through authorized API endpoints only.
 */
export class S3ObjectStorage implements ObjectStorage {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(options: S3ObjectStorageOptions) {
    this.bucket = options.bucket;
    this.client = new S3Client({
      endpoint: options.endpoint,
      region: options.region,
      forcePathStyle: options.forcePathStyle,
      credentials: {
        accessKeyId: options.accessKeyId,
        secretAccessKey: options.secretAccessKey,
      },
      requestHandler: { requestTimeout: REQUEST_TIMEOUT_MS, connectionTimeout: REQUEST_TIMEOUT_MS },
      maxAttempts: 2,
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ContentLength: body.length,
      }),
    );
  }

  async get(key: string): Promise<StoredObject | null> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      if (!(result.Body instanceof Readable)) {
        throw new Error('Object storage returned a body that is not a Node.js stream');
      }
      return {
        body: result.Body,
        contentType: result.ContentType ?? 'application/octet-stream',
        ...(result.ContentLength === undefined ? {} : { contentLength: result.ContentLength }),
      };
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    // S3 answers success for a missing key, so no special case is needed.
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async checkReady(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch (error) {
      // Rethrow without the SDK error as `cause`: its request metadata can include signed
      // headers, and this message reaches the logs.
      const reason = error instanceof S3ServiceException ? error.name : 'unreachable';
      // eslint-disable-next-line preserve-caught-error -- the cause is dropped on purpose
      throw new Error(`Object storage is not ready: ${reason}`);
    }
  }

  close(): void {
    this.client.destroy();
  }
}
