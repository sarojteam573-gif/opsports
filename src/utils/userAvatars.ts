import type { UserProfile } from '../types/tournament';

export const USER_AVATAR_LOGOS = [
  '/assets/aistudio/IMG_20261130_011533_5538849c.jpg',
  '/assets/aistudio/IMG_20261130_011523_4f3492ea.jpg',
  '/assets/aistudio/IMG_20261130_011455_3e6bff2d.jpg',
  '/assets/aistudio/IMG_20261130_011505_9fdb4e28.jpg',
  '/assets/aistudio/IMG_20261130_011440_c9e9901b.jpg',
  '/assets/aistudio/IMG_20261130_011329_23c8bb6d.jpg',
  '/assets/aistudio/IMG_20261130_011429_cbdf4f7d.jpg',
  '/assets/aistudio/IMG_20261130_011311_46bd8e5f.jpg',
  '/assets/aistudio/IMG_20261130_011244_1419ae51.jpg',
  '/assets/aistudio/IMG_20261130_011416_61b631cd.jpg',
  '/assets/aistudio/IMG_20261130_011515_9493a9d2.jpg',
  '/assets/aistudio/IMG_20261130_011404_4f58c0b2.jpg',
  '/assets/aistudio/IMG_20261130_011226_7efc5baa.jpg',
] as const;

export function isValidAvatarIndex(index: unknown): index is number {
  return (
    typeof index === 'number' &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < USER_AVATAR_LOGOS.length
  );
}

export function deriveAvatarIndex(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % USER_AVATAR_LOGOS.length;
}

export function pickLeastUsedAvatarIndex(
  existingUsers: Array<Pick<UserProfile, 'regKey' | 'avatarIndex'>>,
  seed: string
): number {
  const total = USER_AVATAR_LOGOS.length;
  const counts = new Array<number>(total).fill(0);

  for (const u of existingUsers) {
    if (!u || !u.regKey) continue;
    const idx = isValidAvatarIndex(u.avatarIndex)
      ? u.avatarIndex
      : deriveAvatarIndex(u.regKey);
    counts[idx] += 1;
  }

  const minCount = Math.min(...counts);
  const startOffset = deriveAvatarIndex(seed);

  for (let offset = 0; offset < total; offset++) {
    const candidate = (startOffset + offset) % total;
    if (counts[candidate] === minCount) {
      return candidate;
    }
  }

  return startOffset;
}

export function getUserAvatarUrl(
  user: Pick<UserProfile, 'regKey' | 'avatarIndex'>
): string {
  const idx = isValidAvatarIndex(user.avatarIndex)
    ? user.avatarIndex
    : deriveAvatarIndex(user.regKey);
  return USER_AVATAR_LOGOS[idx];
}
