import { USER_AVATAR_LOGOS } from './userAvatars';

export interface DailyWinner {
  rank: number;
  name: string;
  earning: number;
  avatarUrl: string;
}

const WINNER_NAME_POOL = [
  'OP VIKRAM',
  'SK RAJA FF',
  'DEVIL ARJUN',
  'TOXIC RAVI',
  'PRO ROHIT',
  'DARK AMAN',
  'KING SAHIL',
  'BOOYAH ANKIT',
  'SHADOW YASH',
  'SULTAN ARYAN',
  'VIPER KARAN',
  'FLAME VIVEK',
  'BOSS DEEPAK',
  'GHOST MOHIT',
  'SNIPER SUMIT',
  'ROYAL KARTIK',
  'ALPHA NILESH',
  'HUNTER AKASH',
  'TIGER HARSH',
  'LEGEND PRANAV',
  'APEX SURYA',
  'PHANTOM AJAY',
  'HEADSHOT RAJ',
  'PRO ADITYA',
  'FIRE MANISH',
  'ELITE SACHIN',
  'OP CHIRAG',
  'STORM NITIN',
  'BLAZE TUSHAR',
  'COBALT KUNAL',
] as const;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getIstDayIndex(nowMs: number = Date.now()): number {
  return Math.floor((nowMs + IST_OFFSET_MS) / DAY_MS);
}

function seededNext(seed: number): number {
  let x = seed | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}

function pickUniqueIndices(count: number, total: number, initialSeed: number): number[] {
  const picked: number[] = [];
  let state = initialSeed >>> 0;
  while (picked.length < count) {
    state = seededNext(state + 0x9e3779b9);
    const idx = state % total;
    if (!picked.includes(idx)) {
      picked.push(idx);
    }
  }
  return picked;
}

export function getTodayLeaderboard(dayIndex: number = getIstDayIndex()): DailyWinner[] {
  // Deterministic per 24-hour IST day, rotating to fresh winners automatically every midnight IST
  const baseSeed = Math.imul(dayIndex + 1013904223, 2654435761) >>> 0;
  const totalWinners = 10;

  const nameIndices = pickUniqueIndices(totalWinners, WINNER_NAME_POOL.length, baseSeed ^ 0x51a7b3c9);
  const avatarIndices = pickUniqueIndices(totalWinners, USER_AVATAR_LOGOS.length, baseSeed ^ 0x7f4a7c15);

  const r1 = seededNext(baseSeed ^ 0x12345678);
  const r2 = seededNext(r1 ^ 0x87654321);
  const r3 = seededNext(r2 ^ 0xabcdef01);

  // Top 3 daily earnings (strictly descending)
  const rank1Earning = 1200 + (r1 % 23) * 50; // ₹1,200 – ₹2,300
  const rank2Earning = Math.min(rank1Earning - 150, 700 + (r2 % 14) * 50); // ₹700 – ₹1,350
  const rank3Earning = Math.min(rank2Earning - 100, 450 + (r3 % 9) * 50); // ₹450 – ₹850

  // Ranks #4 to #10 step down realistically toward ₹100
  const earnings: number[] = [rank1Earning, rank2Earning, rank3Earning];
  let prev = rank3Earning;
  let roll = r3;
  for (let rank = 4; rank <= totalWinners; rank++) {
    roll = seededNext(roll ^ (rank * 0x45d9f3b));
    const remaining = totalWinners - rank;
    const minFloor = 100 + remaining * 20;
    const step = 30 + (roll % 4) * 10; // ₹30 – ₹60 step down
    const nextVal = Math.max(minFloor, Math.min(prev - 20, prev - step));
    // Round cleanly to nearest ₹10
    const rounded = Math.max(100, Math.round(nextVal / 10) * 10);
    earnings.push(rounded);
    prev = rounded;
  }

  return Array.from({ length: totalWinners }, (_, idx) => ({
    rank: idx + 1,
    name: WINNER_NAME_POOL[nameIndices[idx]],
    earning: earnings[idx],
    avatarUrl: USER_AVATAR_LOGOS[avatarIndices[idx]],
  }));
}

export function getTodayWinners(dayIndex: number = getIstDayIndex()): [
  DailyWinner,
  DailyWinner,
  DailyWinner,
] {
  const board = getTodayLeaderboard(dayIndex);
  return [board[0], board[1], board[2]];
}
