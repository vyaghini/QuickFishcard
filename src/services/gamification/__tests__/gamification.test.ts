import type { Progress } from '@/domain/types';
import {
  applyReview,
  effectiveStreak,
  GOAL_BONUS_XP,
  goalProgress,
  levelInfo,
  localDayKey,
  previousDayKey,
  streakAtRisk,
  XP_PER_CARD,
  xpToReachLevel,
} from '..';

const fresh: Progress = {
  xp: 0,
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDate: null,
  todayDate: null,
  todayReviewCount: 0,
  goalBonusDate: null,
};

// Reviews `n` cards on one day, returning the last result and the progress after all of them.
function reviewMany(start: Progress, day: string, n: number, goal = 20) {
  let progress = start;
  let last = applyReview(progress, day, goal);
  progress = last.progress;
  for (let i = 1; i < n; i++) {
    last = applyReview(progress, day, goal);
    progress = last.progress;
  }
  return { progress, last };
}

describe('days', () => {
  it('turns a timestamp into its local day', () => {
    expect(localDayKey(new Date(2026, 11, 31, 23, 59, 59).getTime())).toBe('2026-12-31');
    expect(localDayKey(new Date(2027, 0, 1, 0, 0, 1).getTime())).toBe('2027-01-01');
    expect(localDayKey(new Date(2026, 5, 5, 12).getTime())).toBe('2026-06-05');
  });

  it.each([
    ['2026-03-01', '2026-02-28'],
    ['2024-03-01', '2024-02-29'],
    ['2026-01-01', '2025-12-31'],
    ['2026-03-29', '2026-03-28'], // daylight saving changes in Europe around here
    ['2026-11-01', '2026-10-31'],
  ])('the day before %s is %s', (day, expected) => {
    expect(previousDayKey(day)).toBe(expected);
  });
});

describe('levels', () => {
  it('follows the 100 x N curve', () => {
    expect([1, 2, 3, 4, 5].map(xpToReachLevel)).toEqual([0, 100, 300, 600, 1000]);
  });

  it.each([
    [0, 1],
    [99, 1],
    [100, 2],
    [299, 2],
    [300, 3],
    [599, 3],
    [600, 4],
    [999, 4],
    [1000, 5],
    [4_500, 10],
    [5_499, 10],
    [5_500, 11],
    [43_500, 30],
  ])('%i XP is level %i', (xp, level) => {
    expect(levelInfo(xp).level).toBe(level);
  });

  it('is consistent at every boundary up to level 200', () => {
    for (let level = 1; level <= 200; level++) {
      const start = xpToReachLevel(level);
      expect(levelInfo(start).level).toBe(level);
      if (level > 1) expect(levelInfo(start - 1).level).toBe(level - 1);
    }
  });

  it('reports how far through the level you are', () => {
    expect(levelInfo(640)).toEqual({
      level: 4,
      xpIntoLevel: 40,
      xpForNextLevel: 400,
      progress: 0.1,
    });
    expect(levelInfo(0)).toMatchObject({
      level: 1,
      xpIntoLevel: 0,
      xpForNextLevel: 100,
      progress: 0,
    });
    expect(levelInfo(150)).toMatchObject({
      level: 2,
      xpIntoLevel: 50,
      xpForNextLevel: 200,
      progress: 0.25,
    });
  });

  it('ignores negative or fractional XP', () => {
    expect(levelInfo(-5).level).toBe(1);
    expect(levelInfo(100.9).level).toBe(2);
  });
});

describe('xp from reviews', () => {
  it('gives the same XP for every card', () => {
    const r = applyReview(fresh, '2026-01-01', 20);
    expect(r.xpGained).toBe(XP_PER_CARD);
    expect(r.progress.xp).toBe(10);
    expect(r.progress.todayReviewCount).toBe(1);
  });

  it('does not change the progress it is given', () => {
    const copy = { ...fresh };
    applyReview(fresh, '2026-01-01', 20);
    expect(fresh).toEqual(copy);
  });

  it('flags a level-up when XP crosses a level boundary', () => {
    const near = { ...fresh, xp: 95 };
    const r = applyReview(near, '2026-01-01', 20);
    expect(r.leveledUp).toBe(true);
    expect(r.level).toBe(2);
    expect(applyReview({ ...fresh, xp: 20 }, '2026-01-01', 20).leveledUp).toBe(false);
  });
});

describe('daily goal bonus', () => {
  it('is paid once, on the card that completes the goal', () => {
    const { progress, last } = reviewMany(fresh, '2026-01-01', 20, 20);
    expect(last.goalReachedNow).toBe(true);
    expect(last.xpGained).toBe(XP_PER_CARD + GOAL_BONUS_XP);
    expect(progress.xp).toBe(20 * XP_PER_CARD + GOAL_BONUS_XP);
    expect(progress.goalBonusDate).toBe('2026-01-01');
  });

  it('is not paid again for cards after the goal, even if the app is reopened', () => {
    const done = reviewMany(fresh, '2026-01-01', 20, 20).progress;
    const more = applyReview(done, '2026-01-01', 20);
    expect(more.goalReachedNow).toBe(false);
    expect(more.xpGained).toBe(XP_PER_CARD);
    const much = reviewMany(done, '2026-01-01', 30, 20).progress;
    expect(much.xp).toBe(done.xp + 30 * XP_PER_CARD);
  });

  it('is available again the next day', () => {
    const day1 = reviewMany(fresh, '2026-01-01', 20, 20).progress;
    const day2 = reviewMany(day1, '2026-01-02', 20, 20);
    expect(day2.last.goalReachedNow).toBe(true);
    expect(day2.progress.xp).toBe(day1.xp + 20 * XP_PER_CARD + GOAL_BONUS_XP);
  });

  it('is paid if the goal is lowered below what was already reviewed', () => {
    const some = reviewMany(fresh, '2026-01-01', 8, 20).progress;
    const r = applyReview(some, '2026-01-01', 5);
    expect(r.goalReachedNow).toBe(true);
  });

  it('treats a goal of 1 as reached on the first card', () => {
    expect(applyReview(fresh, '2026-01-01', 1).goalReachedNow).toBe(true);
  });
});

describe('day rollover', () => {
  it("restarts today's count on a new day", () => {
    const day1 = reviewMany(fresh, '2026-01-01', 7).progress;
    expect(day1.todayReviewCount).toBe(7);
    const day2 = applyReview(day1, '2026-01-02', 20);
    expect(day2.progress.todayReviewCount).toBe(1);
    expect(day2.progress.todayDate).toBe('2026-01-02');
  });

  it('handles month and year boundaries', () => {
    const dec31 = applyReview(fresh, '2025-12-31', 20).progress;
    const jan1 = applyReview(dec31, '2026-01-01', 20);
    expect(jan1.progress.currentStreak).toBe(2);
  });
});

describe('streak', () => {
  it('starts at 1 on the first review', () => {
    const r = applyReview(fresh, '2026-01-01', 20);
    expect(r.progress.currentStreak).toBe(1);
    expect(r.streakIncreased).toBe(true);
  });

  it('does not grow again within the same day', () => {
    const first = applyReview(fresh, '2026-01-01', 20);
    const second = applyReview(first.progress, '2026-01-01', 20);
    expect(second.progress.currentStreak).toBe(1);
    expect(second.streakIncreased).toBe(false);
  });

  it('grows by one for each consecutive day', () => {
    let p = fresh;
    for (const day of ['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']) {
      p = applyReview(p, day, 20).progress;
    }
    expect(p.currentStreak).toBe(4);
    expect(p.longestStreak).toBe(4);
  });

  it('restarts at 1 after a missed day but remembers the longest', () => {
    let p = fresh;
    for (const day of ['2026-01-01', '2026-01-02', '2026-01-03'])
      p = applyReview(p, day, 20).progress;
    const back = applyReview(p, '2026-01-05', 20); // skipped the 4th
    expect(back.progress.currentStreak).toBe(1);
    expect(back.progress.longestStreak).toBe(3);
  });

  it('shows a streak as ended once a day has been missed', () => {
    const p = applyReview(applyReview(fresh, '2026-01-01', 20).progress, '2026-01-02', 20).progress;
    expect(effectiveStreak(p, '2026-01-02')).toBe(2); // reviewed today
    expect(effectiveStreak(p, '2026-01-03')).toBe(2); // yesterday: still alive
    expect(effectiveStreak(p, '2026-01-04')).toBe(0); // missed a whole day
    expect(effectiveStreak(fresh, '2026-01-01')).toBe(0);
  });

  it('is at risk only when yesterday was the last review and today has none', () => {
    const p = applyReview(fresh, '2026-01-01', 20).progress;
    expect(streakAtRisk(p, '2026-01-01')).toBe(false);
    expect(streakAtRisk(p, '2026-01-02')).toBe(true);
    expect(streakAtRisk(p, '2026-01-03')).toBe(false);
    expect(streakAtRisk(fresh, '2026-01-02')).toBe(false);
  });
});

describe('goal ring', () => {
  it("counts only today's reviews", () => {
    const p = reviewMany(fresh, '2026-01-01', 14).progress;
    expect(goalProgress(p, '2026-01-01', 20)).toEqual({
      done: 14,
      goal: 20,
      fraction: 0.7,
      reached: false,
    });
    expect(goalProgress(p, '2026-01-02', 20)).toMatchObject({
      done: 0,
      fraction: 0,
      reached: false,
    });
  });

  it('stops at full and reports reached', () => {
    const p = reviewMany(fresh, '2026-01-01', 25).progress;
    expect(goalProgress(p, '2026-01-01', 20)).toMatchObject({
      done: 25,
      fraction: 1,
      reached: true,
    });
  });

  it('copes with a goal of zero', () => {
    expect(goalProgress(fresh, '2026-01-01', 0).goal).toBe(1);
  });
});
