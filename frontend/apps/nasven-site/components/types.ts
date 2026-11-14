/** Rule 06 / Ranneeti report §4.1 — mandatory honesty label on every public claim. */
export type ClaimStatus = 'LIVE' | 'BETA' | 'ROADMAP';

export interface EcosystemProject {
  id: string;
  title: string;
  subtitle: string;
  category: 'education' | 'cloud' | 'social' | 'ai';
  tag: string;
  badgeColor: string;
  claimStatus: ClaimStatus;
  description: string;
  longDescription: string;
  features: string[];
  specs: {
    label: string;
    value: string;
    status?: ClaimStatus;
  }[];
  techStack: string[];
  metrics: string;
}

export interface NavLink {
  name: string;
  href: string;
}
