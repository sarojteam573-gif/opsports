import type { MatchMode } from '../types/tournament';

export const MODE_BANNERS = {
  oneVsOne: '/assets/aistudio/file_000000004af881f5a61abc07064477b2_98e899b3.png',
  twoVsTwo: '/assets/aistudio/file_0000000055b081f5aa2bf6cf4cda301f_87a490c2.png',
  fourVsFour: '/assets/aistudio/file_0000000096d881f5993c74b342a92d47_e8ff3eb6.png',
  clashSquadFourVsFour: '/assets/aistudio/file_000000005fec81f5abc1d7f31c84e3d9_981e3ef4.png',
  clashSquadTwoVsTwo: '/assets/aistudio/file_00000000c14881f5b188ed5060587dde_dc8b6294.png',
  clashSquadOneVsFour: '/assets/aistudio/file_00000000fef481f58b086d250f7747fb_f22acf82.png',
  battleRoyaleCategory: '/assets/aistudio/file_000000002adc81fabc3b83319a10ed3a_90224258.png',
  classSquadCategory: '/assets/aistudio/file_0000000017588211b624ac960145b5d8_f6752afd.png',
} as const;

export const MATCH_LOGO_OPTIONS: Array<{
  id: string;
  label: string;
  category: 'Better Royal Game' | 'Class Squad';
  url: string;
}> = [
  {
    id: 'br-solo',
    label: 'Better Royal Solo (1v1)',
    category: 'Better Royal Game',
    url: MODE_BANNERS.oneVsOne,
  },
  {
    id: 'br-duo',
    label: 'Better Royal Duo (2v2)',
    category: 'Better Royal Game',
    url: MODE_BANNERS.twoVsTwo,
  },
  {
    id: 'br-squad',
    label: 'Better Royal Squad (4v4)',
    category: 'Better Royal Game',
    url: MODE_BANNERS.fourVsFour,
  },
  {
    id: 'cs-4v4',
    label: 'Class Squad 4 VS 4',
    category: 'Class Squad',
    url: MODE_BANNERS.clashSquadFourVsFour,
  },
  {
    id: 'cs-2v2',
    label: 'Class Squad 2 VS 2',
    category: 'Class Squad',
    url: MODE_BANNERS.clashSquadTwoVsTwo,
  },
  {
    id: 'cs-1v4',
    label: 'Class Squad 1 VS 4',
    category: 'Class Squad',
    url: MODE_BANNERS.clashSquadOneVsFour,
  },
  {
    id: 'br-main-logo',
    label: 'Better Royal Main Logo',
    category: 'Better Royal Game',
    url: MODE_BANNERS.battleRoyaleCategory,
  },
  {
    id: 'cs-main-logo',
    label: 'Class Squad Main Logo',
    category: 'Class Squad',
    url: MODE_BANNERS.classSquadCategory,
  },
];

export function getMatchModeBanner(
  mode: MatchMode,
  title?: string,
  bannerUrl?: string
): string {
  if (bannerUrl && bannerUrl.trim()) {
    return bannerUrl.trim();
  }
  const lowerTitle = (title || '').toLowerCase();
  switch (mode) {
    case 'Solo':
      return MODE_BANNERS.oneVsOne;
    case 'Duo':
      return MODE_BANNERS.twoVsTwo;
    case 'Clash Squad 4v4': {
      if (lowerTitle.includes('2v2') || lowerTitle.includes('2 vs 2')) {
        return MODE_BANNERS.clashSquadTwoVsTwo;
      }
      if (lowerTitle.includes('1v4') || lowerTitle.includes('1 vs 4')) {
        return MODE_BANNERS.clashSquadOneVsFour;
      }
      return MODE_BANNERS.clashSquadFourVsFour;
    }
    case 'Squad':
    default: {
      if (lowerTitle.includes('pioneer') || lowerTitle.includes('squad game')) {
        return MODE_BANNERS.twoVsTwo;
      }
      return MODE_BANNERS.fourVsFour;
    }
  }
}

const DEFAULT_MATCH_CODES: Record<string, string> = {
  'ff-free-bermuda-solo-01': '83848',
  'ff-free-squad-booyah-02': '47291',
  'ff-free-cs-4v4-03': '61934',
  'ff-free-cs-2v2-06': '73418',
  'ff-free-cs-1v4-07': '85926',
  'ff-free-purgatory-duo-04': '52087',
  'ff-free-kalahari-solo-05': '94312',
};

export function getMatchCode(match: {
  id?: string;
  matchId?: string;
  matchCode?: string;
}): string {
  if (match.matchCode) {
    const clean = match.matchCode.replace(/^#/, '').trim();
    if (clean) return clean;
  }
  const key = match.id || match.matchId || '';
  if (key && DEFAULT_MATCH_CODES[key]) {
    return DEFAULT_MATCH_CODES[key];
  }
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = 10000 + (Math.abs(hash >>> 0) % 90000);
  return String(num);
}
