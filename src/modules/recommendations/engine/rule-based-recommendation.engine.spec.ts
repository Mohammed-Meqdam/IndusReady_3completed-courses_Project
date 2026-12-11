import { RuleBasedRecommendationEngine } from './rule-based-recommendation.engine';

describe('RuleBasedRecommendationEngine', () => {
  const engine = new RuleBasedRecommendationEngine();
  const student = { focusDomainId: 'software', skillIds: ['node', 'ts', 'sql'] };

  it('scores focus domain (+3) and each shared skill (+2), best first, and explains why', () => {
    const ranked = engine.rank(student, [
      { id: 'one-skill', focusDomainId: 'data', skillIds: ['sql', 'python'] },
      { id: 'domain-and-two-skills', focusDomainId: 'software', skillIds: ['node', 'ts', 'react'] },
      { id: 'domain-only', focusDomainId: 'software', skillIds: ['go'] },
      { id: 'nothing-in-common', focusDomainId: 'cloud', skillIds: ['docker'] },
    ]);
    expect(ranked).toEqual([
      {
        opportunityId: 'domain-and-two-skills',
        score: 7,
        matchedFocusDomain: true,
        matchedSkillIds: ['node', 'ts'],
      },
      { opportunityId: 'domain-only', score: 3, matchedFocusDomain: true, matchedSkillIds: [] },
      { opportunityId: 'one-skill', score: 2, matchedFocusDomain: false, matchedSkillIds: ['sql'] },
    ]);
  });

  it('keeps the incoming order for equal scores and never matches a missing focus domain', () => {
    const ranked = engine.rank({ focusDomainId: null, skillIds: ['sql'] }, [
      { id: 'a', focusDomainId: null, skillIds: ['sql'] },
      { id: 'b', focusDomainId: null, skillIds: ['sql'] },
    ]);
    expect(ranked.map((r) => r.opportunityId)).toEqual(['a', 'b']);
    expect(ranked.every((r) => !r.matchedFocusDomain)).toBe(true);
  });
});
