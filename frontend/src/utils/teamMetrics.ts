import type { CandidateCardData, RoleSearchSpec } from '../types/api';

export interface SynergyLink {
  fromRole: string;
  toRole: string;
  sharedSkills: string[];
}

export interface TeamCompatibilityMetrics {
  overallScore: number;
  relevanceScore: number;
  coverageScore: number;
  synergyScore: number;
  selectedCount: number;
  totalRoles: number;
  synergyLinks: SynergyLink[];
  remoteCompatible: boolean;
}

function getAllSkills(cand: CandidateCardData): Map<string, string> {
  const map = new Map<string, string>();
  for (const s of [...cand.matched_skills, ...cand.skills]) {
    const key = s.trim().toLowerCase();
    if (key && !map.has(key)) {
      map.set(key, s.trim());
    }
  }
  return map;
}

export function computeTeamCompatibility(
  roles: RoleSearchSpec[],
  selectedByRole: Record<string, CandidateCardData>
): TeamCompatibilityMetrics {
  const entries = Object.entries(selectedByRole);
  const selectedCount = entries.length;
  const totalRoles = Math.max(roles.length, selectedCount);

  if (selectedCount === 0) {
    return {
      overallScore: 0,
      relevanceScore: 0,
      coverageScore: 0,
      synergyScore: 0,
      selectedCount: 0,
      totalRoles,
      synergyLinks: [],
      remoteCompatible: false,
    };
  }

  const scores = entries.map(([, c]) => (c.match_score !== null ? c.match_score : 80));
  const relevanceScore = Math.round(
    scores.reduce((sum, val) => sum + val, 0) / scores.length
  );

  const coverageScore =
    totalRoles > 0 ? Math.round((selectedCount / totalRoles) * 100) : 100;

  const synergyLinks: SynergyLink[] = [];
  let sharedPairs = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const [roleA, candA] = entries[i];
    const skillsA = getAllSkills(candA);

    for (let j = i + 1; j < entries.length; j += 1) {
      const [roleB, candB] = entries[j];
      const skillsB = getAllSkills(candB);

      const shared: string[] = [];
      for (const [key, label] of skillsA.entries()) {
        if (skillsB.has(key)) shared.push(label);
      }

      if (shared.length > 0) {
        sharedPairs += 1;
        synergyLinks.push({
          fromRole: roleA,
          toRole: roleB,
          sharedSkills: shared.slice(0, 3),
        });
      }
    }
  }

  const remoteCount = entries.filter(([, c]) =>
    c.work_modes.some((w) => {
      const low = w.toLowerCase();
      return low.includes('remote') || low.includes('удалён') || low.includes('удален');
    })
  ).length;
  const remoteCompatible =
    selectedCount > 0 && remoteCount >= Math.ceil(selectedCount * 0.6);

  const totalPairs = (selectedCount * (selectedCount - 1)) / 2;
  const pairRatio = totalPairs > 0 ? sharedPairs / totalPairs : 1;
  const synergyScore = Math.min(
    100,
    Math.round(55 + pairRatio * 30 + (remoteCompatible ? 15 : 5))
  );

  const overallScore = Math.min(
    100,
    Math.round(relevanceScore * 0.55 + coverageScore * 0.25 + synergyScore * 0.2)
  );

  return {
    overallScore,
    relevanceScore,
    coverageScore,
    synergyScore,
    selectedCount,
    totalRoles,
    synergyLinks,
    remoteCompatible,
  };
}