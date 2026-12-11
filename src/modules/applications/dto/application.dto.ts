import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import { OpportunitySummaryDto } from '@modules/opportunities/dto/opportunity.dto';
import { APPLICATION_LIMITS, ApplicationStatus, valuesOf } from '@shared/constants';

const trim = Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value,
);

/** The statuses a company can move an application to (WITHDRAWN is the student's). */
export const COMPANY_TARGET_STATUSES = [
  ApplicationStatus.UNDER_REVIEW,
  ApplicationStatus.SHORTLISTED,
  ApplicationStatus.REJECTED,
  ApplicationStatus.SELECTED,
] as const;

// --- Requests ------------------------------------------------------------------------------

export class ApplyDto {
  @ApiProperty({ format: 'uuid', description: 'A published listing whose deadline has not passed' })
  @IsUUID()
  opportunityId: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: APPLICATION_LIMITS.coverLetterMax,
  })
  @IsOptional()
  @trim
  @IsString()
  @MaxLength(APPLICATION_LIMITS.coverLetterMax)
  coverLetter?: string | null;

  @ApiProperty({
    format: 'uuid',
    description:
      'Required (FR-25): one of your documents of type CV. Only this document is shared with the company, ' +
      'and the application stays linked to it (it cannot be deleted while the application is active).',
  })
  @IsUUID()
  cvDocumentId: string;
}

export class ListMyApplicationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: valuesOf(ApplicationStatus) })
  @IsOptional()
  @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;

  @ApiPropertyOptional({
    description: 'createdAt | updatedAt (default createdAt:desc)',
    example: 'updatedAt:desc',
  })
  declare sort?: string;
}

export class ListCompanyApplicationsQueryDto extends ListMyApplicationsQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Only applications to this listing of mine' })
  @IsOptional()
  @IsUUID()
  opportunityId?: string;
}

export class ChangeApplicationStatusDto {
  @ApiProperty({ enum: COMPANY_TARGET_STATUSES, example: ApplicationStatus.UNDER_REVIEW })
  @IsIn(COMPANY_TARGET_STATUSES)
  status: (typeof COMPANY_TARGET_STATUSES)[number];

  @ApiPropertyOptional({
    description: 'Shown to the student',
    maxLength: APPLICATION_LIMITS.noteMax,
  })
  @IsOptional()
  @trim
  @IsString()
  @MinLength(1)
  @MaxLength(APPLICATION_LIMITS.noteMax)
  note?: string;
}

// --- Responses ---------------------------------------------------------------------------

export class StatusChangeDto {
  @ApiProperty({
    enum: valuesOf(ApplicationStatus),
    nullable: true,
    description: 'null for the submission',
  })
  fromStatus: ApplicationStatus | null;
  @ApiProperty({ enum: valuesOf(ApplicationStatus) }) toStatus: ApplicationStatus;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty({ format: 'date-time' }) changedAt: string;
}

export class MyApplicationDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: valuesOf(ApplicationStatus) }) status: ApplicationStatus;
  @ApiProperty({ type: OpportunitySummaryDto }) opportunity: OpportunitySummaryDto;
  @ApiProperty({ type: String, nullable: true }) coverLetter: string | null;
  @ApiProperty({ format: 'uuid', description: 'The CV sent with this application' })
  cvDocumentId: string;
  @ApiProperty({ description: 'The student can still withdraw' }) canWithdraw: boolean;
  @ApiProperty({ format: 'date-time' }) submittedAt: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
}

export class MyApplicationDetailDto extends MyApplicationDto {
  @ApiProperty({ type: [StatusChangeDto], description: 'Oldest first' }) history: StatusChangeDto[];
}

export class ApplicantDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Use GET /students/:userId/profile for the full profile',
  })
  userId: string;
  @ApiProperty({ example: 'Amina' }) firstName: string;
  @ApiProperty({ example: 'Example' }) lastName: string;
  @ApiProperty({ type: String, nullable: true }) headline: string | null;
}

export class ApplicationListingRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Backend Developer Intern' }) title: string;
}

export class CompanyApplicationDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: valuesOf(ApplicationStatus) }) status: ApplicationStatus;
  @ApiProperty({ type: ApplicationListingRefDto }) opportunity: ApplicationListingRefDto;
  @ApiProperty({ type: ApplicantDto }) student: ApplicantDto;
  @ApiProperty({ type: String, nullable: true }) coverLetter: string | null;
  @ApiProperty({
    enum: COMPANY_TARGET_STATUSES,
    isArray: true,
    description: 'Statuses you can move it to now',
  })
  allowedNextStatuses: ApplicationStatus[];
  @ApiProperty({ format: 'date-time' }) submittedAt: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
}

export class CompanyApplicationDetailDto extends CompanyApplicationDto {
  @ApiProperty({ type: [StatusChangeDto], description: 'Oldest first' }) history: StatusChangeDto[];
}
