import type { AppConfig } from '../../src/common/config/config.js';

/** Configuration for tests: throwaway values only, never real credentials. */
export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'test',
    logLevel: 'silent',
    apiPort: 4000,
    appOrigin: 'http://localhost:3000',
    databaseUrl: 'postgresql://test:test@localhost:5432/test',
    objectStorage: {
      endpoint: 'http://localhost:9000',
      region: 'us-east-1',
      bucket: 'company-logos',
      accessKeyId: 'test-access-key',
      secretAccessKey: 'test-secret-key',
      forcePathStyle: true,
    },
    ...overrides,
  };
}
