import type { CardRepository, SettingsRepository, StatsRepository } from '@/data/repositories';
import type { Card } from '@/domain/types';
import { localDayBounds } from '@/services/gamification';
import { PracticeSession } from './PracticeSession';

export type SessionDeps = {
  cards: CardRepository;
  settings: SettingsRepository;
  stats: StatsRepository;
};

export type SessionPlan = {
  due: Card[];
  fresh: Card[];
  newToday: number; // new cards already started today
  newAllowance: number; // how many more may start today
};

// Cards to practise now: every card that is due (most overdue first), then never-reviewed cards,
// oldest first, up to the daily limit of new cards.
export async function planSession(deps: SessionDeps, now: number): Promise<SessionPlan> {
  const { newCardsPerDay } = await deps.settings.getAll();
  const { start, end } = localDayBounds(now);
  const newToday = await deps.stats.countFirstReviews(start, end);
  const newAllowance = Math.max(0, newCardsPerDay - newToday);
  const [due, fresh] = await Promise.all([
    deps.cards.listDue(now),
    deps.cards.listNew(newAllowance),
  ]);
  return { due, fresh, newToday, newAllowance };
}

export async function buildSession(deps: SessionDeps, now: number): Promise<PracticeSession> {
  const plan = await planSession(deps, now);
  return new PracticeSession([...plan.due, ...plan.fresh]);
}
