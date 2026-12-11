import { Global, Module } from '@nestjs/common';
import { Argon2PasswordHasher, PASSWORD_HASHER } from './password-hasher';

@Global()
@Module({
  providers: [{ provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher }],
  exports: [PASSWORD_HASHER],
})
export class SecurityModule {}
