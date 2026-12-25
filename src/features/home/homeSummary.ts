import type { CardCounts } from '@/data/repositories';
import type { Progress } from '@/domain/types';
import {
  effectiveStreak,
  goalProgress,
  levelInfo,
  streakAtRisk,
  type GoalProgress,
  type LevelInfo,
} from '@/services/gamification';
import type { GulpPose } from '@/ui/Gulp';

export type HomeSummary = {
  streak: number;
  streakAtRisk: boolean;
  level: LevelInfo;
  goal: GoalProgress;
  /** Cards that can be practised now: due cards plus never-reviewed ones. */
  practiceCount: number;
  headline: string;
  subline: string;
  pose: GulpPose;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Everything the Home screen shows, worked out from stored data. No React in here.
export function homeSummary(input: {
  progress: Progress;
  counts: CardCounts;
  dailyGoal: number;
  today: string;
  /** New cards that may still be started today. Defaults to no limit. */
  newAllowance?: number;
}): HomeSummary {
  const { progress, counts, dailyGoal, today } = input;
  const streak = effectiveStreak(progress, today);
  const atRisk = streakAtRisk(progress, today);
  const practiceCount = counts.due + Math.min(counts.new, input.newAllowance ?? counts.new);

  let headline: string;
  let subline: string;
  let pose: GulpPose;

  if (counts.all === 0) {
    headline = 'Feed me words!';
    subline = 'Add your first words to get started.';
    pose = 'hungry';
  } else if (practiceCount > 0) {
    headline = 'Gulp is hungry!';
    subline =
      atRisk && streak > 0
        ? `Practice today to keep your ${plural(streak, 'day')} streak.`
        : `${plural(practiceCount, 'card')} ready to review`;
    pose = 'hungry';
  } else {
    headline = 'Gulp is full!';
    subline =
      counts.problems > 0 ? 'Some words need a look in My cards.' : 'Nothing to review right now.';
    pose = 'idle';
  }

  return {
    streak,
    streakAtRisk: atRisk,
    level: levelInfo(progress.xp),
    goal: goalProgress(progress, today, dailyGoal),
    practiceCount,
    headline,
    subline,
    pose,
  };
}

export function goalCaption(goal: GoalProgress): string {
  if (goal.reached) return 'Goal reached! Great job.';
  if (goal.done === 0) return `${plural(goal.goal, 'card')} to go today.`;
  return `${goal.done} of ${goal.goal} cards. Keep going!`;
}
