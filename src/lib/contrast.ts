import { PAIR_CONTRASTS, pairKey } from '../data/contrasts';
import { getService } from '../data/services';
import type { Lang, Text } from '../data/types';

export interface Contrast {
  /** 'curated' is a hand-written pair; 'derived' is assembled from both services' fields. */
  kind: 'curated' | 'derived';
  text: Text;
}

const pickWhen = (id: string, lang: Lang): string => {
  const s = getService(id);
  return lang === 'en'
    ? `Pick ${s.name} when ${s.whenToPick.en}`
    : `${s.name}は「${s.whenToPick.ja}」ときの札`;
};

/** One line explaining why `answerId` was right and `otherId` was not. Never empty. */
export function getContrast(answerId: string, otherId: string): Contrast {
  if (answerId === otherId) throw new Error('A contrast needs two different services');
  const curated = PAIR_CONTRASTS.get(pairKey(answerId, otherId));
  if (curated) return { kind: 'curated', text: curated };
  return {
    kind: 'derived',
    text: {
      en: `${pickWhen(answerId, 'en')}. ${pickWhen(otherId, 'en')}.`,
      ja: `${pickWhen(answerId, 'ja')}。${pickWhen(otherId, 'ja')}。`,
    },
  };
}
