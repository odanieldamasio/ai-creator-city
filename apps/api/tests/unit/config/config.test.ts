import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../../../src/common/config/config.js';

const validEnv = {
  APP_ORIGIN: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://acc:super-secret-db-password@localhost:5432/acc',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_REGION: 'us-east-1',
  S3_BUCKET: 'company-logos',
  S3_ACCESS_KEY_ID: 'access-key',
  S3_SECRET_ACCESS_KEY: 'super-secret-s3-key',
};

function configError(env: NodeJS.ProcessEnv): ConfigError {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) return error;
    throw error;
  }
  throw new Error('expected a ConfigError');
}

describe('loadConfig', () => {
  it('builds the configuration with defaults', () => {
    const config = loadConfig(validEnv);
    expect(config).toMatchObject({
      nodeEnv: 'development',
      logLevel: 'info',
      apiPort: 4000,
      appOrigin: 'http://localhost:3000',
      objectStorage: { bucket: 'company-logos', forcePathStyle: false },
    });
  });

  it('parses the port and boolean flags', () => {
    const config = loadConfig({ ...validEnv, API_PORT: '4100', S3_FORCE_PATH_STYLE: 'true' });
    expect(config.apiPort).toBe(4100);
    expect(config.objectStorage.forcePathStyle).toBe(true);
  });

  it('fails fast listing every missing variable', () => {
    const error = configError({});
    expect(error.problems).toEqual(
      expect.arrayContaining([
        'APP_ORIGIN is required',
        'DATABASE_URL is required',
        'S3_SECRET_ACCESS_KEY is required',
      ]),
    );
  });

  it.each(['http://localhost:3000/', 'http://localhost:3000/app', 'ftp://localhost'])(
    'rejects APP_ORIGIN %s',
    (origin) => {
      expect(configError({ ...validEnv, APP_ORIGIN: origin }).problems[0]).toMatch(/^APP_ORIGIN /);
    },
  );

  it('never includes secret values in its error message', () => {
    const error = configError({
      ...validEnv,
      DATABASE_URL: 'mysql://u:super-secret-db-password@h/d',
    });
    expect(error.message).toMatch(/DATABASE_URL/);
    expect(error.message).not.toMatch(/super-secret/);
  });
});
