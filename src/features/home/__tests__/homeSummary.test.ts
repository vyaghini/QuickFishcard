import type { Progress } from '@/domain/types';
import { goalCaption, homeSummary } from '../homeSummary';

const base: Progress = {
  xp: 0,
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDate: null,
  todayDate: null,
  todayReviewCount: 0,
  goalBonusDate: null,
};
const counts = (
  o: Partial<Record<'all' | 'due' | 'new' | 'problems' | 'pending', number>> = {},
) => ({
  all: 0,
  due: 0,
  new: 0,
  problems: 0,
  pending: 0,
  ...o,
});
const summary = (progress: Partial<Progress>, c = counts(), today = '2026-01-10', dailyGoal = 20) =>
  homeSummary({ progress: { ...base, ...progress }, counts: c, dailyGoal, today });

describe('homeSummary: the message', () => {
  it('invites a new user to add words', () => {
    expect(summary({}, counts())).toMatchObject({
      headline: 'Feed me words!',
      subline: 'Add your first words to get started.',
      pose: 'hungry',
      practiceCount: 0,
    });
  });

  it('counts due and new cards together', () => {
    const s = summary({}, counts({ all: 30, due: 12, new: 3 }));
    expect(s).toMatchObject({
      headline: 'Gulp is hungry!',
      subline: '15 cards ready to review',
      pose: 'hungry',
      practiceCount: 15,
    });
  });

  it('uses the singular for one card', () => {
    expect(summary({}, counts({ all: 5, due: 1 })).subline).toBe('1 card ready to review');
  });

  it('says Gulp is full when nothing is due', () => {
    expect(summary({}, counts({ all: 5 }))).toMatchObject({
      headline: 'Gulp is full!',
      subline: 'Nothing to review right now.',
      pose: 'idle',
      practiceCount: 0,
    });
  });

  it('points to My cards when words need attention', () => {
    expect(summary({}, counts({ all: 5, problems: 2 })).subline).toBe(
      'Some words need a look in My cards.',
    );
  });

  it('reminds you of a streak that is at risk', () => {
    const s = summary(
      { currentStreak: 6, lastActiveDate: '2026-01-09' },
      counts({ all: 9, due: 4 }),
    );
    expect(s.streakAtRisk).toBe(true);
    expect(s.subline).toBe('Practice today to keep your 6 days streak.');
  });
});

describe('homeSummary: the daily limit of new cards', () => {
  it('counts only as many new cards as are still allowed today', () => {
    const s = homeSummary({
      progress: base,
      counts: counts({ all: 30, due: 2, new: 10 }),
      dailyGoal: 20,
      today: '2026-01-10',
      newAllowance: 3,
    });
    expect(s.practiceCount).toBe(5);
  });

  it('says Gulp is full when only new cards are left and none are allowed today', () => {
    const s = homeSummary({
      progress: base,
      counts: counts({ all: 30, new: 10 }),
      dailyGoal: 20,
      today: '2026-01-10',
      newAllowance: 0,
    });
    expect(s).toMatchObject({ practiceCount: 0, headline: 'Gulp is full!' });
  });
});

describe('homeSummary: numbers', () => {
  it('shows the streak only while it is alive', () => {
    expect(summary({ currentStreak: 6, lastActiveDate: '2026-01-10' }).streak).toBe(6);
    expect(summary({ currentStreak: 6, lastActiveDate: '2026-01-09' }).streak).toBe(6);
    expect(summary({ currentStreak: 6, lastActiveDate: '2026-01-07' }).streak).toBe(0);
  });

  it('works out the level and progress through it', () => {
    expect(summary({ xp: 640 }).level).toMatchObject({
      level: 4,
      xpIntoLevel: 40,
      xpForNextLevel: 400,
    });
  });

  it("counts only today's reviews toward the goal", () => {
    expect(summary({ todayDate: '2026-01-10', todayReviewCount: 14 }).goal).toMatchObject({
      done: 14,
      goal: 20,
      fraction: 0.7,
    });
    expect(summary({ todayDate: '2026-01-09', todayReviewCount: 14 }).goal.done).toBe(0);
  });
});

describe('goalCaption', () => {
  const goal = (done: number) => ({
    done,
    goal: 20,
    fraction: Math.min(1, done / 20),
    reached: done >= 20,
  });
  it('encourages at each stage', () => {
    expect(goalCaption(goal(0))).toBe('20 cards to go today.');
    expect(goalCaption(goal(14))).toBe('14 of 20 cards. Keep going!');
    expect(goalCaption(goal(20))).toBe('Goal reached! Great job.');
    expect(goalCaption({ done: 0, goal: 1, fraction: 0, reached: false })).toBe(
      '1 card to go today.',
    );
  });
});
