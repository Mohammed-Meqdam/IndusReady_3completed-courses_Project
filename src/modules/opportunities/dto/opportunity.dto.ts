import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import { CategoryRefDto } from '@modules/categories/dto/category.dto';
import {
  MODERATION_LIMITS,
  OPPORTUNITY_LIMITS as L,
  OpportunityStatus,
  OpportunityType,
  valuesOf,
} from '@shared/constants';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

/** Query strings are text: only the exact words true/false count (implicit casting would make "false" true). */
const queryBoolean = Transform(({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value,
);

// --- Company side ---------------------------------------------------------------------

export class CreateOpportunityDto {
  @ApiProperty({
    example: 'Backend Developer Intern',
    minLength: L.titleMin,
    maxLength: L.titleMax,
  })
  @trim
  @IsString()
  @MinLength(L.titleMin)
  @MaxLength(L.titleMax)
  title: string;

  @ApiProperty({
    example: 'Build REST APIs with NestJS alongside senior engineers.',
    minLength: L.descriptionMin,
    maxLength: L.descriptionMax,
  })
  @trim
  @IsString()
  @MinLength(L.descriptionMin)
  @MaxLength(L.descriptionMax)
  description: string;

  @ApiProperty({ enum: valuesOf(OpportunityType), example: OpportunityType.INTERNSHIP })
  @IsEnum(OpportunityType)
  type: OpportunityType;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'FOCUS_DOMAIN category id',
  })
  @IsOptional()
  @IsUUID()
  focusDomainId?: string | null;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: `SKILL category ids (max ${L.maxSkills})`,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(L.maxSkills)
  @IsUUID('all', { each: true })
  skillIds?: string[];

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Cairo',
    maxLength: 100,
    description: 'Required unless isRemote',
  })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(100)
  location?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isRemote?: boolean;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2027-03-31T23:59:59Z',
    description: 'Must be in the future',
  })
  @Type(() => Date)
  @IsDate()
  deadline: Date;
}

/** PATCH semantics: omit = keep, null = clear (only for nullable fields). */
export class UpdateOpportunityDto {
  @ApiPropertyOptional({ minLength: L.titleMin, maxLength: L.titleMax })
  @ValidateIf((o: UpdateOpportunityDto) => o.title !== undefined)
  @trim
  @IsString()
  @MinLength(L.titleMin)
  @MaxLength(L.titleMax)
  title?: string;

  @ApiPropertyOptional({ minLength: L.descriptionMin, maxLength: L.descriptionMax })
  @ValidateIf((o: UpdateOpportunityDto) => o.description !== undefined)
  @trim
  @IsString()
  @MinLength(L.descriptionMin)
  @MaxLength(L.descriptionMax)
  description?: string;

  @ApiPropertyOptional({ enum: valuesOf(OpportunityType) })
  @ValidateIf((o: UpdateOpportunityDto) => o.type !== undefined)
  @IsEnum(OpportunityType)
  type?: OpportunityType;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  focusDomainId?: string | null;

  @ApiPropertyOptional({ type: [String], format: 'uuid', description: 'Replaces the whole list' })
  @ValidateIf((o: UpdateOpportunityDto) => o.skillIds !== undefined)
  @IsArray()
  @ArrayMaxSize(L.maxSkills)
  @IsUUID('all', { each: true })
  skillIds?: string[];

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100 })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(100)
  location?: string | null;

  @ApiPropertyOptional()
  @ValidateIf((o: UpdateOpportunityDto) => o.isRemote !== undefined)
  @IsBoolean()
  isRemote?: boolean;

  @ApiPropertyOptional({ type: String, format: 'date-time', description: 'Must be in the future' })
  @ValidateIf((o: UpdateOpportunityDto) => o.deadline !== undefined)
  @Type(() => Date)
  @IsDate()
  deadline?: Date;
}

export class ListMyOpportunitiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: valuesOf(OpportunityStatus) })
  @IsOptional()
  @IsEnum(OpportunityStatus)
  status?: OpportunityStatus;

  @ApiPropertyOptional({
    description: 'createdAt | deadline | title (default createdAt:desc)',
    example: 'deadline:asc',
  })
  declare sort?: string;
}

export class AdminListOpportunitiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: valuesOf(OpportunityStatus) })
  @IsOptional()
  @IsEnum(OpportunityStatus)
  status?: OpportunityStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiPropertyOptional({ description: 'Part of the title, case-insensitive' })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(100)
  title?: string;

  @ApiPropertyOptional({ description: 'createdAt | deadline | title (default createdAt:desc)' })
  declare sort?: string;
}

export class ModerateOpportunityDto {
  @ApiProperty({
    enum: ['TAKE_DOWN', 'CLOSE'],
    description:
      'TAKE_DOWN: hide it (REJECTED), the company can fix and republish. CLOSE: end it for good (CLOSED).',
  })
  @IsIn(['TAKE_DOWN', 'CLOSE'])
  action: 'TAKE_DOWN' | 'CLOSE';

  @ApiProperty({
    description: 'Shown to the company and kept in the audit log',
    minLength: MODERATION_LIMITS.adminReasonMin,
    maxLength: MODERATION_LIMITS.adminReasonMax,
    example: 'Misleading pay information',
  })
  @trim
  @IsString()
  @MinLength(MODERATION_LIMITS.adminReasonMin)
  @MaxLength(MODERATION_LIMITS.adminReasonMax)
  reason: string;
}

// --- Public search ----------------------------------------------------------------------

export class SearchOpportunitiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Keywords; every word must appear in the title, description or location',
    example: 'backend node',
  })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: valuesOf(OpportunityType) })
  @IsOptional()
  @IsEnum(OpportunityType)
  type?: OpportunityType;

  @ApiPropertyOptional({ format: 'uuid', description: 'FOCUS_DOMAIN category id' })
  @IsOptional()
  @IsUUID()
  focusDomainId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Listings that need this SKILL category' })
  @IsOptional()
  @IsUUID()
  skillId?: string;

  @ApiPropertyOptional({ description: 'Part of the location, case-insensitive', example: 'cairo' })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(100)
  location?: string;

  @ApiPropertyOptional({ type: Boolean, description: '`true` or `false`' })
  @IsOptional()
  @queryBoolean
  @IsBoolean()
  isRemote?: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Deadline on or after this moment',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  deadlineAfter?: Date;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Deadline on or before this moment',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  deadlineBefore?: Date;

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description: 'Also show listings whose deadline has passed',
  })
  @IsOptional()
  @queryBoolean
  @IsBoolean()
  includeExpired?: boolean;

  @ApiPropertyOptional({
    description: 'publishedAt | deadline | title (default publishedAt:desc)',
    example: 'deadline:asc',
  })
  declare sort?: string;
}

// --- Responses ----------------------------------------------------------------------------

export class CompanyRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Brightpath Software' }) name: string;
}

export class OpportunitySummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Backend Developer Intern' }) title: string;
  @ApiProperty({ enum: valuesOf(OpportunityType) }) type: OpportunityType;
  @ApiProperty({ enum: valuesOf(OpportunityStatus) }) status: OpportunityStatus;
  @ApiProperty({ type: CompanyRefDto }) company: CompanyRefDto;
  @ApiProperty({ type: CategoryRefDto, nullable: true }) focusDomain: CategoryRefDto | null;
  @ApiProperty({ type: [CategoryRefDto] }) skills: CategoryRefDto[];
  @ApiProperty({ type: String, nullable: true }) location: string | null;
  @ApiProperty() isRemote: boolean;
  @ApiProperty({ format: 'date-time' }) deadline: string;
  @ApiProperty({
    description: 'PUBLISHED and the deadline has not passed: students can apply (BR-03)',
  })
  isOpen: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) publishedAt: string | null;
}

export class OpportunityResponseDto extends OpportunitySummaryDto {
  @ApiProperty() description: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) closedAt: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
}

export class SavedOpportunityDto {
  @ApiProperty({ format: 'date-time' }) savedAt: string;
  @ApiProperty({
    type: OpportunitySummaryDto,
    description: 'May be CLOSED or past its deadline by now',
  })
  opportunity: OpportunitySummaryDto;
}
