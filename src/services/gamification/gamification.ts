import type { Progress } from '@/domain/types';

// All the numbers are here so they are easy to tune after the pilot.
export const XP_PER_CARD = 10;
export const GOAL_BONUS_XP = 50;
export const LEVEL_XP_STEP = 100; // going from level N to N+1 takes 100 x N XP

// Nothing in this file depends on how a card was rated: Hard, Good and Easy all count the same.

// ---- Days ----------------------------------------------------------------------------------

/** The local calendar day of a timestamp, as YYYY-MM-DD. The day changes at local midnight. */
export function localDayKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Start (inclusive) and end (exclusive) of the local day containing a timestamp, in epoch ms. */
export function localDayBounds(ms: number): { start: number; end: number } {
  const d = new Date(ms);
  return {
    start: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
    end: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(),
  };
}

/** The day before a YYYY-MM-DD key. Uses UTC maths so daylight saving cannot skip or repeat a day. */
export function previousDayKey(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${prev.getUTCFullYear()}-${pad(prev.getUTCMonth() + 1)}-${pad(prev.getUTCDate())}`;
}

// ---- Levels --------------------------------------------------------------------------------

/** Total XP needed to reach a level (level 1 needs 0, level 2 needs 100, level 3 needs 300, ...). */
export function xpToReachLevel(level: number): number {
  return (LEVEL_XP_STEP * level * (level - 1)) / 2;
}

export type LevelInfo = {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number; // XP needed to go from this level to the next
  progress: number; // 0 to 1 through the current level
};

export function levelInfo(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(xp));
  // Solve LEVEL_XP_STEP * N * (N - 1) / 2 <= xp for N, then correct any rounding.
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * total) / LEVEL_XP_STEP)) / 2));
  while (xpToReachLevel(level) > total) level--;
  while (xpToReachLevel(level + 1) <= total) level++;

  const xpIntoLevel = total - xpToReachLevel(level);
  const xpForNextLevel = LEVEL_XP_STEP * level;
  return { level, xpIntoLevel, xpForNextLevel, progress: xpIntoLevel / xpForNextLevel };
}

// ---- Reviews -------------------------------------------------------------------------------

export type ReviewResult = {
  progress: Progress;
  xpGained: number;
  leveledUp: boolean;
  level: number;
  goalReachedNow: boolean; // the daily goal was completed by this review
  streakIncreased: boolean; // this was the first review of a new day that kept or started a streak
};

/**
 * Records one reviewed card. `today` is the local day key of the review and `dailyGoal` the number
 * of cards in the daily goal. Returns the new progress; the input is not changed.
 */
export function applyReview(progress: Progress, today: string, dailyGoal: number): ReviewResult {
  const sameDay = progress.todayDate === today;
  const reviewsToday = (sameDay ? progress.todayReviewCount : 0) + 1;

  let xpGained = XP_PER_CARD;
  let goalBonusDate = progress.goalBonusDate;
  // The bonus is paid once per day, however many cards are reviewed after the goal.
  const goalReachedNow = reviewsToday >= dailyGoal && goalBonusDate !== today;
  if (goalReachedNow) {
    xpGained += GOAL_BONUS_XP;
    goalBonusDate = today;
  }

  let currentStreak = progress.currentStreak;
  let streakIncreased = false;
  if (progress.lastActiveDate !== today) {
    streakIncreased = true;
    currentStreak =
      progress.lastActiveDate === previousDayKey(today) ? progress.currentStreak + 1 : 1;
  }

  const xp = progress.xp + xpGained;
  const before = levelInfo(progress.xp).level;
  const after = levelInfo(xp).level;

  return {
    progress: {
      xp,
      currentStreak,
      longestStreak: Math.max(progress.longestStreak, currentStreak),
      lastActiveDate: today,
      todayDate: today,
      todayReviewCount: reviewsToday,
      goalBonusDate,
    },
    xpGained,
    leveledUp: after > before,
    level: after,
    goalReachedNow,
    streakIncreased,
  };
}

// ---- Display helpers -----------------------------------------------------------------------

/** The streak to show today. A streak that was not continued yesterday or today has ended. */
export function effectiveStreak(progress: Progress, today: string): number {
  const last = progress.lastActiveDate;
  return last === today || last === previousDayKey(today) ? progress.currentStreak : 0;
}

/** True when there is a streak to lose: the last review was yesterday and none has happened today. */
export function streakAtRisk(progress: Progress, today: string): boolean {
  return progress.currentStreak > 0 && progress.lastActiveDate === previousDayKey(today);
}

export type GoalProgress = { done: number; goal: number; fraction: number; reached: boolean };

export function goalProgress(progress: Progress, today: string, dailyGoal: number): GoalProgress {
  const done = progress.todayDate === today ? progress.todayReviewCount : 0;
  const goal = Math.max(1, dailyGoal);
  return { done, goal, fraction: Math.min(1, done / goal), reached: done >= goal };
}
