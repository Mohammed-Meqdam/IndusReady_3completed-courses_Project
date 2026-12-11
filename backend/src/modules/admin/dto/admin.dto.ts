import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import {
  AccountStatus,
  ApplicationStatus,
  MODERATION_LIMITS,
  Role,
  valuesOf,
} from '@shared/constants';

export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Part of the email, case-insensitive', example: 'amina' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  email?: string;

  @ApiPropertyOptional({ enum: valuesOf(Role) })
  @IsOptional()
  @IsIn(valuesOf(Role))
  role?: Role;

  @ApiPropertyOptional({ enum: valuesOf(AccountStatus) })
  @IsOptional()
  @IsIn(valuesOf(AccountStatus))
  status?: AccountStatus;

  @ApiPropertyOptional({
    description: 'Sort by `createdAt`, `email` or `lastLoginAt` (default `createdAt:desc`)',
  })
  declare sort?: string;
}

export class SuspendUserDto {
  @ApiProperty({
    minLength: MODERATION_LIMITS.adminReasonMin,
    maxLength: MODERATION_LIMITS.adminReasonMax,
    example: 'Posted fake listings asking for payment.',
    description: 'Kept in the audit log',
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(MODERATION_LIMITS.adminReasonMin)
  @MaxLength(MODERATION_LIMITS.adminReasonMax)
  reason: string;
}

export class DashboardCompaniesDto {
  @ApiProperty({ example: 12 }) total: number;
  @ApiProperty({ example: 3, description: 'Waiting for verification' }) pendingVerification: number;
}

export class DashboardApplicationsDto {
  @ApiProperty({ example: 40 }) total: number;

  @ApiProperty({
    type: 'object',
    properties: Object.fromEntries(
      valuesOf(ApplicationStatus).map((s) => [s, { type: 'integer' }]),
    ),
    example: {
      SUBMITTED: 10,
      UNDER_REVIEW: 8,
      SHORTLISTED: 5,
      REJECTED: 9,
      SELECTED: 3,
      WITHDRAWN: 5,
    },
  })
  byStatus: Record<ApplicationStatus, number>;
}

export class DashboardDto {
  @ApiProperty({ example: 120 }) students: number;
  @ApiProperty({ type: DashboardCompaniesDto }) companies: DashboardCompaniesDto;
  @ApiProperty({ example: 25, description: 'Published listings whose deadline is ahead' })
  openOpportunities: number;
  @ApiProperty({ type: DashboardApplicationsDto }) applications: DashboardApplicationsDto;
  @ApiProperty({ example: 2, description: 'Reports OPEN or UNDER_REVIEW' }) pendingReports: number;
}
