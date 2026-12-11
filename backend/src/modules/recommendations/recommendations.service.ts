import { Inject, Injectable } from '@nestjs/common';
import { ApplicationsService } from '@modules/applications/applications.service';
import { OpportunitiesService } from '@modules/opportunities/opportunities.service';
import { StudentsService } from '@modules/students/students.service';
import { AuthUser } from '@shared/interfaces';
import { RecommendationDto, RecommendationReasonDto } from './dto/recommendation.dto';
import { RECOMMENDATION_ENGINE, type RecommendationEngine } from './engine/recommendation-engine';

/** How many open listings are ranked. Enough for the MVP; a search engine would pre-filter. */
const CANDIDATE_POOL = 500;

@Injectable()
export class RecommendationsService {
  constructor(
    @Inject(RECOMMENDATION_ENGINE) private readonly engine: RecommendationEngine,
    private readonly students: StudentsService,
    private readonly opportunities: OpportunitiesService,
    private readonly applications: ApplicationsService,
  ) {}

  /** Open listings the student hasn't applied to, ranked by focus domain and skills. */
  async forStudent(student: AuthUser, limit: number): Promise<RecommendationDto[]> {
    const interests = await this.students.getMatchingProfile(student.id);
    if (!interests.focusDomainId && !interests.skillIds.length) return []; // nothing to match on yet

    const [candidates, applied] = await Promise.all([
      this.opportunities.findOpenCandidates(CANDIDATE_POOL),
      this.applications.listAppliedOpportunityIds(student.id),
    ]);
    const appliedIds = new Set(applied);
    const pool = candidates.filter((o) => !appliedIds.has(o.id));

    const ranked = this.engine.rank(interests, pool).slice(0, limit);
    const byId = new Map(pool.map((o) => [o.id, o]));
    const summaries = await this.opportunities.toSummaries(
      ranked.map((r) => byId.get(r.opportunityId)!),
    );

    return ranked.map((r, i) => {
      const summary = summaries[i];
      const reasons: RecommendationReasonDto[] = [];
      if (r.matchedFocusDomain && summary.focusDomain) {
        reasons.push({
          code: 'FOCUS_DOMAIN',
          message: `Matches your focus domain: ${summary.focusDomain.name}`,
        });
      }
      if (r.matchedSkillIds.length) {
        const names = summary.skills
          .filter((s) => r.matchedSkillIds.includes(s.id))
          .map((s) => s.name);
        const n = r.matchedSkillIds.length;
        reasons.push({
          code: 'SKILLS',
          message: `Uses ${n} of your skill${n > 1 ? 's' : ''}: ${names.join(', ')}`,
        });
      }
      return { opportunity: summary, score: r.score, reasons };
    });
  }
}
