export const RECOMMENDATION_ENGINE = Symbol('RECOMMENDATION_ENGINE');

export interface StudentInterests {
  focusDomainId: string | null;
  skillIds: string[];
}

export interface RecommendationCandidate {
  id: string;
  focusDomainId: string | null;
  skillIds: string[];
}

/** One ranked listing and WHY it was picked (recommendations must be explainable). */
export interface RankedRecommendation {
  opportunityId: string;
  score: number;
  matchedFocusDomain: boolean;
  matchedSkillIds: string[];
}

/**
 * Ranking port. Rule-based now; a smarter engine (embeddings, collaborative
 * filtering) can replace it without touching the service or API, as long as it
 * still says why each listing was chosen.
 */
export interface RecommendationEngine {
  /** Best first; listings with nothing in common with the student are left out. */
  rank(student: StudentInterests, candidates: RecommendationCandidate[]): RankedRecommendation[];
}
