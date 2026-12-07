import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { GenericContainer, Wait } from 'testcontainers';
import type { AppConfig } from '../../src/common/config/config.js';

/** Disposable MinIO (S3-compatible) for integration tests, matching docker-compose.yml. */

// Same image as docker-compose.yml (MinIO no longer publishes images on Docker Hub).
const MINIO_IMAGE = 'cgr.dev/chainguard/minio:latest';
const ACCESS_KEY = 'test-access-key';
// Throwaway credential for a container that lives only for the test run.
const SECRET_KEY = 'test-secret-key-for-minio';
const BUCKET = 'company-logos-test';

export interface TestObjectStorage {
  readonly config: AppConfig['objectStorage'];
  stop(): Promise<void>;
}

export async function startTestObjectStorage(): Promise<TestObjectStorage> {
  const container = await new GenericContainer(MINIO_IMAGE)
    .withCommand(['server', '/data'])
    .withEnvironment({ MINIO_ROOT_USER: ACCESS_KEY, MINIO_ROOT_PASSWORD: SECRET_KEY })
    .withExposedPorts(9000)
    .withWaitStrategy(Wait.forHttp('/minio/health/ready', 9000))
    .start();
  const config: AppConfig['objectStorage'] = {
    endpoint: `http://${container.getHost()}:${container.getMappedPort(9000)}`,
    region: 'us-east-1',
    bucket: BUCKET,
    accessKeyId: ACCESS_KEY,
    secretAccessKey: SECRET_KEY,
    forcePathStyle: true,
  };
  const client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: { accessKeyId: ACCESS_KEY, secretAccessKey: SECRET_KEY },
  });
  try {
    await client.send(new CreateBucketCommand({ Bucket: BUCKET }));
  } finally {
    client.destroy();
  }
  return {
    config,
    stop: async () => {
      await container.stop();
    },
  };
}
