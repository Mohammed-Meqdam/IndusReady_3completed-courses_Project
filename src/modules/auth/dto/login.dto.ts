import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { EmailField } from './credentials.fields';

export class LoginDto {
  @EmailField() email: string;

  // No strength rules on login: only on choosing a password.
  @ApiProperty({ example: 'Demo@12345' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}
