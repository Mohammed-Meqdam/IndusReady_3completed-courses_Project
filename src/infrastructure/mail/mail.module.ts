import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '@config/configuration';
import { ConsoleMailDriver } from './console-mail.driver';
import { MAIL_SERVICE, MailService } from './mail.interface';

@Global()
@Module({
  providers: [
    {
      provide: MAIL_SERVICE,
      inject: [ConfigService],
      // Driver chosen by MAIL_DRIVER. Add 'smtp' here later; no consumer changes.
      useFactory: (config: ConfigService<AppConfig, true>): MailService => {
        switch (config.get('mail', { infer: true }).driver) {
          case 'console':
            return new ConsoleMailDriver();
        }
      },
    },
  ],
  exports: [MAIL_SERVICE],
})
export class MailModule {}
