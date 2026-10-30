export interface EcosystemProject {
  id: string;
  title: string;
  subtitle: string;
  category: 'education' | 'cloud' | 'social' | 'ai';
  tag: string;
  badgeColor: string;
  description: string;
  longDescription: string;
  features: string[];
  specs: {
    label: string;
    value: string;
  }[];
  techStack: string[];
  metrics: string;
}

export interface NavLink {
  name: string;
  href: string;
}
