import volunteerismImg from './images/objective_volunteerism_1796740075800.jpg';
import leadershipImg from './images/objective_leadership_1796740077083.jpg';
import awarenessImg from './images/objective_awareness_1796740077030.jpg';
import integrationImg from './images/objective_integration_1796740082904.jpg';
import type { ObjectiveIconKey } from '../types/nss';

export const OBJECTIVE_DEFAULT_IMAGES: Record<string, string> = {
  'obj-1': volunteerismImg,
  'obj-2': leadershipImg,
  'obj-3': awarenessImg,
  'obj-4': integrationImg,
  community: volunteerismImg,
  leadership: leadershipImg,
  civic: awarenessImg,
  democracy: integrationImg,
  needs: leadershipImg,
  knowledge: awarenessImg,
  outreach: volunteerismImg,
};

export function resolveObjectiveIllustration(id?: string, icon?: ObjectiveIconKey, customImageUrl?: string): string {
  if (customImageUrl && customImageUrl.trim()) {
    return customImageUrl.trim();
  }
  if (id && OBJECTIVE_DEFAULT_IMAGES[id]) {
    return OBJECTIVE_DEFAULT_IMAGES[id];
  }
  if (icon && OBJECTIVE_DEFAULT_IMAGES[icon]) {
    return OBJECTIVE_DEFAULT_IMAGES[icon];
  }
  return volunteerismImg;
}
