export const overlapRules = {
  weights: { hometown: 25, interests: 25, languages: 20, graduation: 15, domain: 15 },
  graduationWindowYears: 6,
  meaningfulPairScore: 18,
  minimumStrongNeighbors: 2,
  tableSize: 6,
} as const;

export type OverlapProfile = {
  hometown: string;
  interests: readonly string[];
  languages: readonly string[];
  graduationYear: number | null;
  domain: string;
};

export function normalizeLabel(label: string) {
  return label.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

export function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizedSet(values: readonly string[]) {
  return new Set(values.map(normalizeLabel).filter(Boolean));
}

function similarity(first: readonly string[], second: readonly string[]) {
  const a = normalizedSet(first);
  const b = normalizedSet(second);
  const shared = [...a].filter((label) => b.has(label)).sort(compareText);
  const union = a.size + b.size - shared.length;
  return { shared, ratio: union ? shared.length / union : 0 };
}

function domainWords(value: string) {
  return normalizeLabel(value).split(/[^\p{L}\p{N}]+/u).filter((word) => word && !["and", "of", "the"].includes(word));
}

const round = (value: number) => Math.round(value * 100) / 100;

export function scoreOverlap(a: OverlapProfile, b: OverlapProfile) {
  const { weights, graduationWindowYears, meaningfulPairScore } = overlapRules;
  const hometown = normalizeLabel(a.hometown);
  const interests = similarity(a.interests, b.interests);
  const languages = similarity(a.languages, b.languages);
  const domain = similarity(domainWords(a.domain), domainWords(b.domain));
  const gap = a.graduationYear !== null && b.graduationYear !== null
    ? Math.abs(a.graduationYear - b.graduationYear) : null;
  const components = {
    hometown: hometown && hometown === normalizeLabel(b.hometown) ? weights.hometown : 0,
    interests: round(interests.ratio * weights.interests),
    languages: round(languages.ratio * weights.languages),
    graduation: gap === null ? 0 : round(Math.max(0, 1 - gap / graduationWindowYears) * weights.graduation),
    domain: round(domain.ratio * weights.domain),
  };
  const total = round(Object.values(components).reduce((sum, value) => sum + value, 0));
  const reasons: string[] = [];
  if (components.hometown) reasons.push(`Same hometown: ${hometown}`);
  if (interests.shared.length) reasons.push(`Shared activities: ${interests.shared.join(", ")}`);
  if (languages.shared.length) reasons.push(`Shared languages: ${languages.shared.join(", ")}`);
  if (components.graduation) reasons.push(gap === 0 ? "Same graduation year" : `Graduated ${gap} ${gap === 1 ? "year" : "years"} apart`);
  if (components.domain) reasons.push(`Related professional domains: ${domain.shared.join(", ")}`);
  const contextual = components.hometown + components.interests + components.languages + components.domain;
  return {
    total, components, sharedInterests: interests.shared, sharedLanguages: languages.shared, reasons,
    meaningful: total >= meaningfulPairScore && contextual > 0,
  };
}
