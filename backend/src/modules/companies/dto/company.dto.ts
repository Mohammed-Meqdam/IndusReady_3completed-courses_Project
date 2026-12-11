import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import { CategoryRefDto } from '@modules/categories/dto/category.dto';
import { CompanyMemberRole, CompanyVerificationStatus, valuesOf } from '@shared/constants';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

/** PATCH semantics: omit = keep, null = clear (name can't be cleared). */
export class UpdateCompanyDto {
  @ApiPropertyOptional({
    example: 'Brightpath Software',
    maxLength: 150,
    description: 'Locked once the company is APPROVED',
  })
  @ValidateIf((o: UpdateCompanyDto) => o.name !== undefined)
  @trim
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'INDUSTRY category id',
  })
  @IsOptional()
  @IsUUID()
  industryId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'https://brightpath.test' })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(255)
  website?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Cairo', maxLength: 100 })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(100)
  location?: string | null;
}

export class PublicCompanyResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Brightpath Software' }) name: string;
  @ApiProperty({ type: CategoryRefDto, nullable: true }) industry: CategoryRefDto | null;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: String, nullable: true }) website: string | null;
  @ApiProperty({ type: String, nullable: true }) location: string | null;
}

export class CompanyResponseDto extends PublicCompanyResponseDto {
  @ApiProperty({ enum: valuesOf(CompanyVerificationStatus) })
  verificationStatus: CompanyVerificationStatus;
  @ApiProperty({ type: String, nullable: true, description: 'Set when REJECTED' }) rejectionReason:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) verifiedAt: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
}

export class MyCompanyResponseDto extends CompanyResponseDto {
  @ApiProperty({ enum: valuesOf(CompanyMemberRole), description: 'Your role in this company' })
  myRole: CompanyMemberRole;
}

export class CompanyMemberDto {
  @ApiProperty({ format: 'uuid' }) userId: string;
  @ApiProperty({ enum: valuesOf(CompanyMemberRole) }) role: CompanyMemberRole;
  @ApiProperty({ format: 'date-time' }) since: string;
}

export class AdminCompanyResponseDto extends CompanyResponseDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) verifiedByUserId: string | null;
  @ApiProperty({ type: [CompanyMemberDto] }) members: CompanyMemberDto[];
}

export class AdminListCompaniesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: valuesOf(CompanyVerificationStatus),
    example: CompanyVerificationStatus.PENDING,
  })
  @IsOptional()
  @IsEnum(CompanyVerificationStatus)
  verificationStatus?: CompanyVerificationStatus;

  @ApiPropertyOptional({ description: 'Part of the company name', example: 'bright' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    description: 'name | createdAt, e.g. `createdAt:asc` (default: oldest pending first)',
    example: 'createdAt:asc',
  })
  declare sort?: string;
}

export class VerificationDecisionDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'], example: 'APPROVED' })
  @IsIn(['APPROVED', 'REJECTED'])
  decision: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    description: 'Required when REJECTED: shown to the company',
    example: 'Website does not match the company name',
    maxLength: 500,
  })
  @ValidateIf((o: VerificationDecisionDto) => o.decision === 'REJECTED' || o.reason !== undefined)
  @trim
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason?: string;
}
