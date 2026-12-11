import { Module } from '@nestjs/common';
import { ApplicationsModule } from '@modules/applications/applications.module';
import { OpportunitiesModule } from '@modules/opportunities/opportunities.module';
import { StudentsModule } from '@modules/students/students.module';
import { RECOMMENDATION_ENGINE } from './engine/recommendation-engine';
import { RuleBasedRecommendationEngine } from './engine/rule-based-recommendation.engine';
import { RecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [StudentsModule, OpportunitiesModule, ApplicationsModule],
  controllers: [RecommendationsController],
  providers: [
    RecommendationsService,
    { provide: RECOMMENDATION_ENGINE, useClass: RuleBasedRecommendationEngine },
  ],
})
export class RecommendationsModule {}
