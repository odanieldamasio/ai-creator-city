import { z } from 'zod';

/**
 * Validated configuration (T016). The API reads `process.env` only here, once at startup, and
 * refuses to start when a value is missing or invalid. Error messages name the variable and the
 * problem, never the value, so secrets cannot leak into logs.
 */

/** Injection token for the `AppConfig` object. */
export const APP_CONFIG = Symbol('APP_CONFIG');

const nonEmpty = z.string().trim().min(1);

/** An origin such as `http://localhost:3000`: scheme, host, and optional port, nothing else. */
const originSchema = z
  .url({ protocol: /^https?$/ })
  .refine((value) => new URL(value).origin === value, {
    message: 'must be an origin (scheme://host[:port]) without a path or trailing slash',
  });

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  APP_ORIGIN: originSchema,
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  S3_ENDPOINT: z.url({ protocol: /^https?$/ }),
  S3_REGION: nonEmpty,
  S3_BUCKET: nonEmpty,
  S3_ACCESS_KEY_ID: nonEmpty,
  S3_SECRET_ACCESS_KEY: nonEmpty,
  S3_FORCE_PATH_STYLE: booleanString.default(false),
});

export interface AppConfig {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  readonly apiPort: number;
  /** Public origin of the web app; state-changing requests from any other origin are rejected. */
  readonly appOrigin: string;
  readonly databaseUrl: string;
  readonly objectStorage: {
    readonly endpoint: string;
    readonly region: string;
    readonly bucket: string;
    readonly accessKeyId: string;
    readonly secretAccessKey: string;
    readonly forcePathStyle: boolean;
  };
}

export class ConfigError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Invalid configuration:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
    this.name = 'ConfigError';
  }
}

/** Builds the configuration from environment variables, or throws a `ConfigError`. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    // Only the variable name and Zod's message: issue `input` values are never included.
    throw new ConfigError(
      result.error.issues.map((issue) => {
        const variable = issue.path.join('.') || '(environment)';
        const message = issue.code === 'invalid_type' ? 'is required' : issue.message;
        return `${variable} ${message}`;
      }),
    );
  }
  const values = result.data;
  return {
    nodeEnv: values.NODE_ENV,
    logLevel: values.LOG_LEVEL,
    apiPort: values.API_PORT,
    appOrigin: values.APP_ORIGIN,
    databaseUrl: values.DATABASE_URL,
    objectStorage: {
      endpoint: values.S3_ENDPOINT,
      region: values.S3_REGION,
      bucket: values.S3_BUCKET,
      accessKeyId: values.S3_ACCESS_KEY_ID,
      secretAccessKey: values.S3_SECRET_ACCESS_KEY,
      forcePathStyle: values.S3_FORCE_PATH_STYLE,
    },
  };
}
