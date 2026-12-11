import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { Achievement } from '../entities/achievement.entity';
import { StudentProfileResponseDto } from './student-profile.dto';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);
const DATE_ONLY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class CreateAchievementDto {
  @ApiProperty({ example: 'Hackathon winner', maxLength: 150 })
  @trim
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'University Tech Club',
    maxLength: 150,
  })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(150)
  issuer?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ApiProperty({
    example: '2026-05-20',
    description: 'Calendar date YYYY-MM-DD, not in the future',
  })
  @Matches(DATE_ONLY, { message: 'achievedOn must be a date like 2026-05-20' })
  achievedOn: string;
}

export class UpdateAchievementDto {
  @ApiPropertyOptional({ example: 'Hackathon winner', maxLength: 150 })
  @ValidateIf((o: UpdateAchievementDto) => o.title !== undefined)
  @trim
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 150 })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(150)
  issuer?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ApiPropertyOptional({ example: '2026-05-20' })
  @ValidateIf((o: UpdateAchievementDto) => o.achievedOn !== undefined)
  @Matches(DATE_ONLY, { message: 'achievedOn must be a date like 2026-05-20' })
  achievedOn?: string;
}

export class AchievementResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Hackathon winner' }) title: string;
  @ApiProperty({ type: String, nullable: true }) issuer: string | null;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ example: '2026-05-20' }) achievedOn: string;

  static from(a: Achievement): AchievementResponseDto {
    return {
      id: a.id,
      title: a.title,
      issuer: a.issuer,
      description: a.description,
      achievedOn: a.achievedOn,
    };
  }
}

/** What a company/admin sees: profile + achievements. */
export class StudentProfileViewDto {
  @ApiProperty({ type: StudentProfileResponseDto }) profile: StudentProfileResponseDto;
  @ApiProperty({ type: [AchievementResponseDto] }) achievements: AchievementResponseDto[];
}
