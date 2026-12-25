export type PermissionState = { granted: boolean; canAskAgain: boolean };

// The few notification operations Gulp needs. The phone version wraps expo-notifications;
// tests use a fake.
export interface NotificationsApi {
  getPermission(): Promise<PermissionState>;
  requestPermission(): Promise<PermissionState>;
  /** Android needs a channel before it will show a notification. Does nothing elsewhere. */
  ensureChannel(): Promise<void>;
  scheduleDaily(n: {
    id: string;
    hour: number;
    minute: number;
    title: string;
    body: string;
  }): Promise<void>;
  /** Ids of everything Gulp has scheduled. */
  listScheduledIds(): Promise<string[]>;
  cancel(id: string): Promise<void>;
}
