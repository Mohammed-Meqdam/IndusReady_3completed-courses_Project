import { Injectable } from '@nestjs/common';
import {
  RankedRecommendation,
  RecommendationCandidate,
  RecommendationEngine,
  StudentInterests,
} from './recommendation-engine';

/** Points per signal. A focus-domain match outweighs one shared skill, not two. */
export const RULE_WEIGHTS = { focusDomain: 3, skill: 2 } as const;

/**
 * score = 3 if the focus domain matches + 2 per skill the student has that the listing asks for.
 * Ties keep the candidates' order (the service passes them soonest-deadline first).
 */
@Injectable()
export class RuleBasedRecommendationEngine implements RecommendationEngine {
  rank(student: StudentInterests, candidates: RecommendationCandidate[]): RankedRecommendation[] {
    const studentSkills = new Set(student.skillIds);
    return candidates
      .map((c) => {
        const matchedFocusDomain =
          student.focusDomainId !== null && c.focusDomainId === student.focusDomainId;
        const matchedSkillIds = c.skillIds.filter((id) => studentSkills.has(id));
        const score =
          (matchedFocusDomain ? RULE_WEIGHTS.focusDomain : 0) +
          matchedSkillIds.length * RULE_WEIGHTS.skill;
        return { opportunityId: c.id, score, matchedFocusDomain, matchedSkillIds };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score); // Array.prototype.sort is stable
  }
}
