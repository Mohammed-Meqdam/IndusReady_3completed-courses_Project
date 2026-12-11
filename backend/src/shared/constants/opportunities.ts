/** Limits for listings, shared with the frontend forms. */
export const OPPORTUNITY_LIMITS = {
  titleMin: 5,
  titleMax: 150,
  descriptionMin: 20,
  descriptionMax: 5000,
  maxSkills: 15,
  /** A student can keep at most this many saved listings. */
  maxSaved: 200,
} as const;
