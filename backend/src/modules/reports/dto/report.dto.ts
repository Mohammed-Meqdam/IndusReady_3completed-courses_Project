import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PaginationQueryDto } from '@common/dto';
import { MODERATION_LIMITS, ReportStatus, ReportTargetType, valuesOf } from '@shared/constants';
import { Report } from '../entities/report.entity';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Statuses an admin can set (OPEN is only the starting state). */
export const ADMIN_SETTABLE_REPORT_STATUSES = [
  ReportStatus.UNDER_REVIEW,
  ReportStatus.RESOLVED,
  ReportStatus.REJECTED,
] as const;
export type AdminSettableReportStatus = (typeof ADMIN_SETTABLE_REPORT_STATUSES)[number];

export const FINAL_REPORT_STATUSES: readonly ReportStatus[] = [
  ReportStatus.RESOLVED,
  ReportStatus.REJECTED,
];

export class CreateReportDto {
  @ApiProperty({ enum: valuesOf(ReportTargetType), example: ReportTargetType.OPPORTUNITY })
  @IsIn(valuesOf(ReportTargetType))
  targetType: ReportTargetType;

  @ApiProperty({ format: 'uuid', description: 'The listing or user being reported' })
  @IsUUID()
  targetId: string;

  @ApiProperty({
    minLength: MODERATION_LIMITS.reasonMin,
    maxLength: MODERATION_LIMITS.reasonMax,
    example: 'The listing asks applicants to pay a registration fee.',
  })
  @Transform(trim)
  @IsString()
  @MinLength(MODERATION_LIMITS.reasonMin)
  @MaxLength(MODERATION_LIMITS.reasonMax)
  reason: string;
}

export class ChangeReportStatusDto {
  @ApiProperty({ enum: ADMIN_SETTABLE_REPORT_STATUSES })
  @IsIn(ADMIN_SETTABLE_REPORT_STATUSES)
  status: AdminSettableReportStatus;

  @ApiPropertyOptional({
    minLength: MODERATION_LIMITS.adminReasonMin,
    maxLength: MODERATION_LIMITS.adminReasonMax,
    description: 'Required for RESOLVED and REJECTED; shown to the reporter.',
    example: 'The listing was taken down.',
  })
  @ValidateIf(
    (o: ChangeReportStatusDto) => FINAL_REPORT_STATUSES.includes(o.status) || o.note !== undefined,
  )
  @Transform(trim)
  @IsString()
  @MinLength(MODERATION_LIMITS.adminReasonMin)
  @MaxLength(MODERATION_LIMITS.adminReasonMax)
  note?: string;
}

export class ListMyReportsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Ignored: always newest first' })
  declare sort?: string;
}

export class AdminListReportsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: valuesOf(ReportStatus) })
  @IsOptional()
  @IsIn(valuesOf(ReportStatus))
  status?: ReportStatus;

  @ApiPropertyOptional({ enum: valuesOf(ReportTargetType) })
  @IsOptional()
  @IsIn(valuesOf(ReportTargetType))
  targetType?: ReportTargetType;

  @ApiPropertyOptional({
    description: 'Sort by `createdAt` (default `createdAt:asc`, oldest first)',
  })
  declare sort?: string;
}

/** What the reporter sees. */
export class ReportResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: valuesOf(ReportTargetType) }) targetType: ReportTargetType;
  @ApiProperty({ format: 'uuid' }) targetId: string;
  @ApiProperty() reason: string;
  @ApiProperty({ enum: valuesOf(ReportStatus) }) status: ReportStatus;
  @ApiProperty({ type: String, nullable: true }) resolutionNote: string | null;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) resolvedAt: string | null;

  static from(r: Report): ReportResponseDto {
    return {
      id: r.id,
      targetType: r.targetType,
      targetId: r.targetId,
      reason: r.reason,
      status: r.status,
      resolutionNote: r.resolutionNote,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
    };
  }
}

export class ReportTargetSummaryDto {
  @ApiProperty({ enum: valuesOf(ReportTargetType) }) type: ReportTargetType;
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Listing title or user email; null if the target no longer exists',
  })
  label: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Listing status or account status, so the admin sees if action was already taken',
  })
  status: string | null;
}

/** What admins see: who reported, who handled it, and what the target is. */
export class AdminReportResponseDto extends ReportResponseDto {
  @ApiProperty({ format: 'uuid' }) reporterUserId: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) handledByUserId: string | null;
  @ApiProperty({ type: ReportTargetSummaryDto }) target: ReportTargetSummaryDto;

  static forAdmin(r: Report, target: ReportTargetSummaryDto): AdminReportResponseDto {
    return {
      ...ReportResponseDto.from(r),
      reporterUserId: r.reporterUserId,
      handledByUserId: r.handledByUserId,
      target,
    };
  }
}
