export type RemainingCandidateKind = 'saved-food' | 'recipe' | 'recent';

/** One loggable thing the user could add — nutrition values are for ONE
 * portion/typical serving (a saved food's default amount, a recipe's one
 * serving, a recent food's last-logged amount), never per-100g. */
export interface RemainingCandidate {
  id: string;
  kind: RemainingCandidateKind;
  name: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  portionLabel: string;
}

export interface RemainingBudget {
  /** Target minus consumed so far today — can be negative (already over). */
  kcal: number;
  proteinG: number;
}

export interface SuggestForRemainingInput {
  remaining: RemainingBudget;
  candidates: RemainingCandidate[];
  maxResults?: number;
}

const MIN_REMAINING_KCAL_TO_SHOW = 120;
const MIN_CANDIDATE_KCAL = 40;
/** Below this, there isn't a meaningful protein shortfall left to chase —
 * the scoring falls back to a calorie-fit-first weighting instead. */
const PROTEIN_NEED_THRESHOLD_G = 5;
const DEFAULT_MAX_RESULTS = 3;
const MAX_PER_KIND = 2;
/** A candidate that alone eats more than this share of what's left reads as
 * "too much, too soon" unless it's actually earning its size by covering a
 * real protein shortfall. */
const OVERSIZE_RATIO = 0.7;
const OVERSIZE_PENALTY = 0.15;
/** proteinFit this high counts as "meaningfully covers the shortfall",
 * exempting an otherwise-oversized candidate from the penalty above. */
const PROTEIN_COVERAGE_EXEMPTION = 0.5;

const WEIGHTS_PROTEIN_NEEDED = { protein: 0.6, kcal: 0.4 };
const WEIGHTS_PROTEIN_NOT_NEEDED = { protein: 0.3, kcal: 0.7 };

function isCandidateEligible(candidate: RemainingCandidate, remaining: RemainingBudget): boolean {
  return candidate.kcal >= MIN_CANDIDATE_KCAL && candidate.kcal <= remaining.kcal;
}

function dedupeByName(candidates: RemainingCandidate[]): RemainingCandidate[] {
  const seen = new Set<string>();
  const result: RemainingCandidate[] = [];
  for (const candidate of candidates) {
    const key = candidate.name.trim().toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(candidate);
  }
  return result;
}

/**
 * Scores one candidate against the remaining budget. Both sub-scores are
 * kept in [0, 1]:
 * - `kcalFit` rewards candidates that land close to (without exceeding —
 *   callers are pre-filtered by `isCandidateEligible`) the remaining
 *   calories, so a tight fit scores near 1 and a tiny snack scores low.
 * - `proteinFit` rewards closing the protein gap, clamped at 0 so a
 *   candidate can never be penalized just for existing once the protein
 *   target is already met (`remaining.proteinG <= 0`).
 * When there's a real protein shortfall (`remaining.proteinG >
 * PROTEIN_NEED_THRESHOLD_G`) protein dominates the mix (0.6/0.4); otherwise
 * calorie fit dominates (0.3/0.7) since there's nothing specific left to
 * chase besides "use up roughly what's left, don't overshoot".
 * A flat penalty discourages single candidates that would eat more than
 * 70% of the remaining calories UNLESS they're earning that size by
 * genuinely covering most of a real protein shortfall.
 */
function scoreCandidate(candidate: RemainingCandidate, remaining: RemainingBudget): number {
  const kcalFit = candidate.kcal / remaining.kcal;
  const proteinFit = Math.max(0, Math.min(candidate.proteinG, remaining.proteinG) / Math.max(remaining.proteinG, 1));

  const proteinNeeded = remaining.proteinG > PROTEIN_NEED_THRESHOLD_G;
  const weights = proteinNeeded ? WEIGHTS_PROTEIN_NEEDED : WEIGHTS_PROTEIN_NOT_NEEDED;
  let score = weights.protein * proteinFit + weights.kcal * kcalFit;

  const isOversized = candidate.kcal > OVERSIZE_RATIO * remaining.kcal;
  const earnsItsSize = proteinNeeded && proteinFit >= PROTEIN_COVERAGE_EXEMPTION;
  if (isOversized && !earnsItsSize) {
    score -= OVERSIZE_PENALTY;
  }

  return score;
}

function compareByNameAsc(a: RemainingCandidate, b: RemainingCandidate): number {
  const nameA = a.name.trim().toLowerCase();
  const nameB = b.name.trim().toLowerCase();
  if (nameA < nameB) {
    return -1;
  }
  if (nameA > nameB) {
    return 1;
  }
  return 0;
}

/**
 * Picks up to `maxResults` candidates worth suggesting to close out today's
 * remaining calories/protein — see `scoreCandidate` for the ranking and the
 * module-level constants for every threshold. Deterministic: ties are
 * always broken by name, so calling this twice with the same input (in any
 * process) returns the same order.
 */
export function suggestForRemaining(input: SuggestForRemainingInput): RemainingCandidate[] {
  const { remaining, candidates, maxResults = DEFAULT_MAX_RESULTS } = input;

  if (remaining.kcal < MIN_REMAINING_KCAL_TO_SHOW) {
    return [];
  }

  const eligible = dedupeByName(candidates.filter((candidate) => isCandidateEligible(candidate, remaining)));

  const scored = eligible
    .map((candidate) => ({ candidate, score: scoreCandidate(candidate, remaining) }))
    .sort((a, b) => b.score - a.score || compareByNameAsc(a.candidate, b.candidate));

  const perKindCount = new Map<RemainingCandidateKind, number>();
  const result: RemainingCandidate[] = [];
  for (const { candidate } of scored) {
    if (result.length >= maxResults) {
      break;
    }
    const kindCount = perKindCount.get(candidate.kind) ?? 0;
    if (kindCount >= MAX_PER_KIND) {
      continue;
    }
    perKindCount.set(candidate.kind, kindCount + 1);
    result.push(candidate);
  }
  return result;
}
