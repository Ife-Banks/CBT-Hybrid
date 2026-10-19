import { Logger, Module } from '@nestjs/common';
import { SchoolConfigService } from '../../common/config/school-config.service';
import { DEVICE_SECRET_STORE, createDeviceSecretStore } from './device-secret.store';

/**
 * The device secret store on its own. Setup writes the secret during
 * activation, the sync signer reads it on every call and the console verifies
 * PIN reset codes with it, so it is shared rather than owned by one module.
 */
@Module({
  providers: [
    {
      provide: DEVICE_SECRET_STORE,
      useFactory: (config: SchoolConfigService) =>
        createDeviceSecretStore(config.dataDir, new Logger('DeviceSecretStore')),
      inject: [SchoolConfigService],
    },
  ],
  exports: [DEVICE_SECRET_STORE],
})
export class DeviceSecretModule {}
