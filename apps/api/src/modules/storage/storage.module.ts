import { Inject, Module, type OnModuleDestroy } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../common/config/config.js';
import { OBJECT_STORAGE, type ObjectStorage } from './object-storage.port.js';
import { S3ObjectStorage } from './s3-object-storage.adapter.js';

/** Provides `ObjectStorage` (`@Inject(OBJECT_STORAGE)`) backed by the configured S3 service. */
@Module({
  providers: [
    {
      provide: OBJECT_STORAGE,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): ObjectStorage => new S3ObjectStorage(config.objectStorage),
    },
  ],
  exports: [OBJECT_STORAGE],
})
export class StorageModule implements OnModuleDestroy {
  constructor(@Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage) {}

  onModuleDestroy(): void {
    if (this.storage instanceof S3ObjectStorage) this.storage.close();
  }
}
