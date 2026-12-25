import { newId } from '@/domain/id';
import type { FsrsState, Progress, ReviewLog } from '@/domain/types';
import type { NewReviewLog, SqlDb, StatsRepository } from './types';

type ProgressRow = {
  xp: number;
  current_streak: number;
  longest_streak: number;
  last_active_date: string | null;
  today_date: string | null;
  today_review_count: number;
  goal_bonus_date: string | null;
};

type LogRow = {
  id: string;
  card_id: string;
  rating: ReviewLog['rating'];
  reviewed_at: number;
  fsrs_snapshot: string | null;
};

function toLog(r: LogRow): ReviewLog {
  return {
    id: r.id,
    cardId: r.card_id,
    rating: r.rating,
    reviewedAt: r.reviewed_at,
    fsrsSnapshot: r.fsrs_snapshot === null ? null : (JSON.parse(r.fsrs_snapshot) as FsrsState),
  };
}

export class SqliteStatsRepository implements StatsRepository {
  constructor(
    private readonly db: SqlDb,
    private readonly now: () => number = Date.now,
    private readonly makeId: () => string = newId,
  ) {}

  async getProgress(): Promise<Progress> {
    const r = await this.db.getFirstAsync<ProgressRow>('SELECT * FROM progress WHERE id = 1');
    if (!r) throw new Error('Progress row is missing');
    return {
      xp: r.xp,
      currentStreak: r.current_streak,
      longestStreak: r.longest_streak,
      lastActiveDate: r.last_active_date,
      todayDate: r.today_date,
      todayReviewCount: r.today_review_count,
      goalBonusDate: r.goal_bonus_date,
    };
  }

  async saveProgress(p: Progress): Promise<void> {
    await this.db.runAsync(
      `UPDATE progress SET xp = ?, current_streak = ?, longest_streak = ?, last_active_date = ?,
         today_date = ?, today_review_count = ?, goal_bonus_date = ? WHERE id = 1`,
      p.xp,
      p.currentStreak,
      p.longestStreak,
      p.lastActiveDate,
      p.todayDate,
      p.todayReviewCount,
      p.goalBonusDate,
    );
  }

  async addReviewLog(log: NewReviewLog): Promise<ReviewLog> {
    const id = this.makeId();
    const t = this.now();
    await this.db.runAsync(
      `INSERT INTO review_logs (id, card_id, rating, reviewed_at, fsrs_snapshot, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      log.cardId,
      log.rating,
      log.reviewedAt,
      log.fsrsSnapshot === null ? null : JSON.stringify(log.fsrsSnapshot),
      t,
      t,
    );
    return { id, ...log };
  }

  async countFirstReviews(from: number, to: number): Promise<number> {
    const r = await this.db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM (
         SELECT card_id, MIN(reviewed_at) AS first FROM review_logs
           WHERE deleted_at IS NULL GROUP BY card_id
       ) WHERE first >= ? AND first < ?`,
      from,
      to,
    );
    return r?.n ?? 0;
  }

  async listAllReviewLogs(): Promise<ReviewLog[]> {
    const rows = await this.db.getAllAsync<LogRow>(
      `SELECT id, card_id, rating, reviewed_at, fsrs_snapshot FROM review_logs
         WHERE deleted_at IS NULL ORDER BY reviewed_at ASC, rowid ASC`,
    );
    return rows.map(toLog);
  }

  async importReviewLog(log: ReviewLog): Promise<boolean> {
    const taken = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM review_logs WHERE id = ?',
      log.id,
    );
    if (taken) return false;
    const card = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM cards WHERE id = ?',
      log.cardId,
    );
    if (!card) return false;
    await this.db.runAsync(
      `INSERT INTO review_logs (id, card_id, rating, reviewed_at, fsrs_snapshot, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      log.id,
      log.cardId,
      log.rating,
      log.reviewedAt,
      log.fsrsSnapshot === null ? null : JSON.stringify(log.fsrsSnapshot),
      log.reviewedAt,
      log.reviewedAt,
    );
    return true;
  }

  async listReviewLogs(cardId: string): Promise<ReviewLog[]> {
    const rows = await this.db.getAllAsync<LogRow>(
      `SELECT id, card_id, rating, reviewed_at, fsrs_snapshot FROM review_logs
         WHERE card_id = ? AND deleted_at IS NULL ORDER BY reviewed_at ASC, id`,
      cardId,
    );
    return rows.map(toLog);
  }
}
