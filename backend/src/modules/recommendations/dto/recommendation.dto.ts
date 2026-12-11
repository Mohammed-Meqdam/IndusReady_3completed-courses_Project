import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { OpportunitySummaryDto } from '@modules/opportunities/dto/opportunity.dto';

export const MAX_RECOMMENDATIONS = 50;

export class RecommendationsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_RECOMMENDATIONS, default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_RECOMMENDATIONS)
  limit: number = 10;
}

export class RecommendationReasonDto {
  @ApiProperty({ enum: ['FOCUS_DOMAIN', 'SKILLS'] }) code: 'FOCUS_DOMAIN' | 'SKILLS';
  @ApiProperty({ example: 'Uses 2 of your skills: Node.js, TypeScript' }) message: string;
}

export class RecommendationDto {
  @ApiProperty({ type: OpportunitySummaryDto }) opportunity: OpportunitySummaryDto;
  @ApiProperty({
    example: 7,
    description: 'Higher is a better match; compare only within one response',
  })
  score: number;
  @ApiProperty({ type: [RecommendationReasonDto] }) reasons: RecommendationReasonDto[];
}
