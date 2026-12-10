import { compareText, normalizeLabel, overlapRules, scoreOverlap, type OverlapProfile } from "./overlap";

export type Participation = "friendship" | "dating";
export type Candidate = OverlapProfile & {
  id: string;
  city: string;
  joinedAt: string;
  modes: readonly Participation[];
  excludedIds: readonly string[];
};

export function canShareTable(a: Candidate, b: Candidate) {
  const city = normalizeLabel(a.city);
  return a.id !== b.id && Boolean(city) && city === normalizeLabel(b.city)
    && a.modes.some((mode) => b.modes.includes(mode))
    && !a.excludedIds.includes(b.id) && !b.excludedIds.includes(a.id);
}

const oldestFirst = (a: Candidate, b: Candidate) => Date.parse(a.joinedAt) - Date.parse(b.joinedAt) || compareText(a.id, b.id);
type Pair = ReturnType<typeof scoreOverlap>;
type Summary = { edgeCounts: number[]; weakestMean: number; mean: number; reached: number };

function summarize(group: readonly Candidate[], pair: (a: Candidate, b: Candidate) => Pair): Summary {
  const sums = group.map(() => 0);
  const neighbors = group.map(() => [] as number[]);
  for (let first = 0; first < group.length; first++) {
    for (let second = first + 1; second < group.length; second++) {
      const result = pair(group[first], group[second]);
      sums[first] += result.total;
      sums[second] += result.total;
      if (result.meaningful) {
        neighbors[first].push(second);
        neighbors[second].push(first);
      }
    }
  }
  const connected = new Set([0]);
  for (const index of connected) {
    for (const neighbor of neighbors[index]) connected.add(neighbor);
  }
  const means = sums.map((sum) => sum / (group.length - 1));
  return {
    edgeCounts: neighbors.map((edges) => edges.length), weakestMean: Math.min(...means),
    mean: means.reduce((sum, value) => sum + value, 0) / group.length, reached: connected.size,
  };
}

function compareGroups(a: Summary, b: Summary) {
  const target = overlapRules.minimumStrongNeighbors;
  const floor = (group: Summary) => Math.min(target, ...group.edgeCounts);
  const supported = (group: Summary) => group.edgeCounts.filter((count) => count >= target).length;
  return floor(a) - floor(b) || a.reached - b.reached || supported(a) - supported(b)
    || a.weakestMean - b.weakestMean || a.mean - b.mean;
}

export function formTables<C extends Candidate>(input: readonly C[]) {
  const sorted = [...input].sort(oldestFirst);
  const cities = new Map<string, C[]>();
  for (const candidate of sorted) {
    const city = normalizeLabel(candidate.city);
    if (!city) continue;
    const pool = cities.get(city) ?? [];
    pool.push(candidate);
    cities.set(city, pool);
  }

  const assigned = new Set<string>();
  const groups: C[][] = [];
  for (const pool of cities.values()) {
    const scores = new Map<string, Pair>();
    function pair(a: Candidate, b: Candidate) {
      const key = a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`;
      const existing = scores.get(key);
      if (existing) return existing;
      const result = scoreOverlap(a, b);
      scores.set(key, result);
      return result;
    }

    let available = pool.length;
    for (const anchor of pool) {
      if (available < overlapRules.tableSize) break;
      if (assigned.has(anchor.id)) continue;
      const group = [anchor];
      let modes = anchor.modes;
      let summary: Summary | undefined;
      while (group.length < overlapRules.tableSize) {
        let best: C | undefined;
        let bestSummary: Summary | undefined;
        for (const candidate of pool) {
          if (assigned.has(candidate.id) || !candidate.modes.some((mode) => modes.includes(mode))
            || !group.every((member) => canShareTable(member, candidate))) continue;
          const result = summarize([...group, candidate], pair);
          if (!bestSummary || compareGroups(result, bestSummary) > 0) {
            best = candidate;
            bestSummary = result;
          }
        }
        if (!best) break;
        group.push(best);
        modes = modes.filter((mode) => best.modes.includes(mode));
        summary = bestSummary;
      }

      if (group.length !== overlapRules.tableSize || summary?.reached !== overlapRules.tableSize
        || summary.edgeCounts.some((edges) => edges < overlapRules.minimumStrongNeighbors)) continue;
      groups.push(group);
      for (const member of group) assigned.add(member.id);
      available -= group.length;
    }
  }
  return { groups, unmatched: sorted.filter((candidate) => !assigned.has(candidate.id)) };
}
