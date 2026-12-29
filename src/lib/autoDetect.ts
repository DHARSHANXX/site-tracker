import type { SectionFloor } from '../types';

export interface AutoDetectResult {
  floorId: string | null;
  floorName: string | null;
  workType: string | null;
}

const FLOOR_ALIAS_PATTERNS: Array<{ matchTokens: RegExp; floorNameMatchers: RegExp }> = [
  {
    matchTokens: /\b(gf|g\/f|g\.f\.?|ground\s*floor|ground)\b/i,
    floorNameMatchers: /\b(ground|gf)\b/i,
  },
  {
    matchTokens: /\b(ff|f\/f|f\.f\.?|1f|1st\s*floor|first\s*floor|first)\b/i,
    floorNameMatchers: /\b(first|1st|ff|1f)\b/i,
  },
  {
    matchTokens: /\b(sf|s\/f|s\.f\.?|2f|2nd\s*floor|second\s*floor|second)\b/i,
    floorNameMatchers: /\b(second|2nd|sf|2f)\b/i,
  },
  {
    matchTokens: /\b(tf|t\/f|t\.f\.?|3f|3rd\s*floor|third\s*floor|third)\b/i,
    floorNameMatchers: /\b(third|3rd|tf|3f)\b/i,
  },
  {
    matchTokens: /\b(4f|4th\s*floor|fourth\s*floor|fourth)\b/i,
    floorNameMatchers: /\b(fourth|4th|4f)\b/i,
  },
  {
    matchTokens: /\b(basement|bf|b\/f|cellar)\b/i,
    floorNameMatchers: /\b(basement|cellar|bf)\b/i,
  },
  {
    matchTokens: /\b(terrace|roof\s*top|rooftop)\b/i,
    floorNameMatchers: /\b(terrace|rooftop|roof)\b/i,
  },
  {
    matchTokens: /\b(common|shared)\b/i,
    floorNameMatchers: /\b(common|shared)\b/i,
  },
];

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Auto-detect Floor and Work Type from an expense description (e.g. "GF brickwork", "FF tile").
 *
 * STRICT RULE:
 * - NEVER guesses a missing floor! If the description doesn't clearly mention a floor
 *   matching an existing floor in `sectionFloors`, `floorId` is strictly `null`.
 * - Matches work types case-insensitively against `knownWorkTypes` (longest name first).
 */
export function detectFloorAndWorkType(
  description: string,
  sectionFloors: SectionFloor[],
  knownWorkTypes: string[]
): AutoDetectResult {
  const clean = description.trim();
  if (!clean) {
    return { floorId: null, floorName: null, workType: null };
  }

  let matchedFloor: SectionFloor | null = null;

  // 1. Check standard floor shortcuts (GF, FF, 1F, 2F, Ground, First, Common, etc.)
  for (const rule of FLOOR_ALIAS_PATTERNS) {
    if (rule.matchTokens.test(clean)) {
      const candidate = sectionFloors.find((f) =>
        rule.floorNameMatchers.test(f.name) ||
        (rule.matchTokens.test('common') && f.is_common)
      );
      if (candidate) {
        matchedFloor = candidate;
        break;
      }
    }
  }

  // 2. Also check exact custom floor names (longest first, skip Common unless typed)
  if (!matchedFloor) {
    const sortedFloors = [...sectionFloors].sort((a, b) => b.name.length - a.name.length);
    for (const floor of sortedFloors) {
      if (floor.name.trim().length < 2) continue;
      const rx = new RegExp(`\\b${escapeRegex(floor.name.trim())}\\b`, 'i');
      if (rx.test(clean)) {
        matchedFloor = floor;
        break;
      }
    }
  }

  // 3. Match Work Type (longest first so e.g. "Wall Plastering" beats "Plastering")
  let matchedWorkType: string | null = null;
  const sortedWorkTypes = [...knownWorkTypes]
    .map((w) => w.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  for (const wt of sortedWorkTypes) {
    const rx = new RegExp(`\\b${escapeRegex(wt)}\\b`, 'i');
    if (rx.test(clean)) {
      matchedWorkType = wt;
      break;
    }
  }

  return {
    floorId: matchedFloor?.id ?? null,
    floorName: matchedFloor?.name ?? null,
    workType: matchedWorkType,
  };
}
