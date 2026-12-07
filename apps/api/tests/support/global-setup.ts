import type { TestProject } from 'vitest/node';
import { startTestDatabase } from './database.js';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Connection URL of the disposable PostgreSQL started for this test run. */
    databaseUrl: string;
  }
}

/** Starts one PostgreSQL container for the whole integration run; tests read it with `inject`. */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const database = await startTestDatabase();
  project.provide('databaseUrl', database.url);
  return async () => {
    await database.stop();
  };
}
