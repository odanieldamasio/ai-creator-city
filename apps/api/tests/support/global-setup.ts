import type { TestProject } from 'vitest/node';
import type { AppConfig } from '../../src/common/config/config.js';
import { startTestDatabase } from './database.js';
import { startTestObjectStorage } from './object-storage.js';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Connection URL of the disposable PostgreSQL started for this test run. */
    databaseUrl: string;
    /** Settings of the disposable MinIO started for this test run. */
    objectStorage: AppConfig['objectStorage'];
  }
}

/**
 * Starts one PostgreSQL and one MinIO container for the whole integration run; tests read them
 * with `inject`.
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const [database, storage] = await Promise.all([startTestDatabase(), startTestObjectStorage()]);
  project.provide('databaseUrl', database.url);
  project.provide('objectStorage', storage.config);
  return async () => {
    await Promise.all([database.stop(), storage.stop()]);
  };
}
