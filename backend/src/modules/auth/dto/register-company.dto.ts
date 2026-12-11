import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, IsUUID, MaxLength } from 'class-validator';
import { EmailField, NameField, NewPasswordField } from './credentials.fields';

/** Registers a company representative account plus its company (verification: PENDING). */
export class RegisterCompanyDto {
  @EmailField() email: string;
  @NewPasswordField() password: string;
  @NameField('Brightpath Software', 150) companyName: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'An INDUSTRY category id (GET /categories?type=INDUSTRY)',
  })
  @IsOptional()
  @IsUUID()
  industryId?: string;

  @ApiPropertyOptional({ example: 'https://brightpath.test', maxLength: 255 })
  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ['http', 'https'] })
  @MaxLength(255)
  website?: string;

  @ApiPropertyOptional({ example: 'Cairo', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  location?: string;
}
