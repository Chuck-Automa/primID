// The only place tier labels are defined. Labels never name a sign-in method:
// phone and Google/Apple each count the same toward Tier 3 and Tier 2.
const TIER_LABELS = {
  0: 'Tier 0',
  1: 'Tier 1 — Single QV',
  2: 'Tier 2',
  3: 'Tier 3',
};

export const tierLabel = (tier) => TIER_LABELS[tier] ?? 'Unverified';
