import type { Readable } from 'node:stream';

/**
 * Private object storage for uploaded files such as company logos (research R11). Domain code
 * depends on this port only; the S3-compatible adapter is the single place that knows the
 * provider (Constitution V).
 */
export interface ObjectStorage {
  /** Stores `body` under `key`, replacing any existing object. */
  put(key: string, body: Buffer, contentType: string): Promise<void>;

  /** The object's content and type, or `null` when no object has that key. */
  get(key: string): Promise<StoredObject | null>;

  /** Removes the object; removing a missing object is not an error. */
  delete(key: string): Promise<void>;

  /** Resolves when the storage is reachable and the bucket exists (health check). */
  checkReady(): Promise<void>;
}

export interface StoredObject {
  readonly body: Readable;
  readonly contentType: string;
  readonly contentLength?: number;
}

/** Injection token for the `ObjectStorage` port. */
export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');
