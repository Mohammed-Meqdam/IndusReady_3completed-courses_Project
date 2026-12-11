import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '@config/configuration';
import { LocalStorageDriver } from './local-storage.driver';
import { STORAGE_SERVICE, StorageService } from './storage.interface';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_SERVICE,
      inject: [ConfigService],
      // Driver chosen by STORAGE_DRIVER. Add 's3' here later; no consumer changes.
      useFactory: (config: ConfigService<AppConfig, true>): StorageService => {
        const storage = config.get('storage', { infer: true });
        switch (storage.driver) {
          case 'local':
            return new LocalStorageDriver(storage.uploadDir);
        }
      },
    },
  ],
  exports: [STORAGE_SERVICE],
})
export class StorageModule {}
