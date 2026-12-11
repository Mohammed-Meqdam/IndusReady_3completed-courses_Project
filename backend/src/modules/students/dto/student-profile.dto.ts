import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { CategoryRefDto } from '@modules/categories/dto/category.dto';
import { ProfileVisibility, valuesOf } from '@shared/constants';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);
const MAX_GRADUATION_YEAR = new Date().getUTCFullYear() + 10;
export const MAX_SKILLS = 30;

/**
 * PATCH semantics: omit a field to keep it, send null to clear an optional one.
 * Required fields (firstName, lastName, profileVisibility) can't be null.
 */
export class UpdateStudentProfileDto {
  @ApiPropertyOptional({ example: 'Amina', maxLength: 100 })
  @ValidateIf((o: UpdateStudentProfileDto) => o.firstName !== undefined)
  @trim
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Example', maxLength: 100 })
  @ValidateIf((o: UpdateStudentProfileDto) => o.lastName !== undefined)
  @trim
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Final-year software engineering student',
    maxLength: 150,
  })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(150)
  headline?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'A FOCUS_DOMAIN category id',
  })
  @IsOptional()
  @IsUUID()
  focusDomainId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Cairo', maxLength: 100 })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(100)
  location?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 2027 })
  @IsOptional()
  @IsInt()
  @Min(1950)
  @Max(MAX_GRADUATION_YEAR)
  graduationYear?: number | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://www.linkedin.com/in/example',
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(255)
  linkedinUrl?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'https://example.dev' })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(255)
  portfolioUrl?: string | null;

  @ApiPropertyOptional({
    enum: valuesOf(ProfileVisibility),
    example: ProfileVisibility.VERIFIED_COMPANIES,
  })
  @ValidateIf((o: UpdateStudentProfileDto) => o.profileVisibility !== undefined)
  @IsEnum(ProfileVisibility)
  profileVisibility?: ProfileVisibility;
}

export class SetSkillsDto {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    maxItems: MAX_SKILLS,
    description: 'SKILL category ids (replaces the whole list)',
  })
  @IsArray()
  @ArrayMaxSize(MAX_SKILLS)
  @IsUUID('all', { each: true })
  skillIds: string[];
}

export class StudentProfileResponseDto {
  @ApiProperty({ format: 'uuid', description: 'The student user id' }) userId: string;
  @ApiProperty({ example: 'Amina' }) firstName: string;
  @ApiProperty({ example: 'Example' }) lastName: string;
  @ApiProperty({ type: String, nullable: true }) headline: string | null;
  @ApiProperty({ type: String, nullable: true }) bio: string | null;
  @ApiProperty({ type: CategoryRefDto, nullable: true }) focusDomain: CategoryRefDto | null;
  @ApiProperty({ type: String, nullable: true }) location: string | null;
  @ApiProperty({ type: Number, nullable: true }) graduationYear: number | null;
  @ApiProperty({ type: String, nullable: true }) linkedinUrl: string | null;
  @ApiProperty({ type: String, nullable: true }) portfolioUrl: string | null;
  @ApiProperty({ enum: valuesOf(ProfileVisibility) }) profileVisibility: ProfileVisibility;
  @ApiProperty({ type: [CategoryRefDto] }) skills: CategoryRefDto[];
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
}
