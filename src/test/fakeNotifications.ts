import type { NotificationsApi, PermissionState } from '@/services/notifications';

export type ScheduledNotification = {
  id: string;
  hour: number;
  minute: number;
  title: string;
  body: string;
};

// An in-memory stand-in for the phone's notification system, for tests.
export function fakeNotifications(initial: PermissionState = { granted: true, canAskAgain: true }) {
  const scheduled = new Map<string, ScheduledNotification>();
  let permission = initial;
  const api: NotificationsApi & {
    scheduled: Map<string, ScheduledNotification>;
    asked: number;
    setPermission(p: PermissionState): void;
  } = {
    scheduled,
    asked: 0,
    setPermission: (p) => {
      permission = p;
    },
    getPermission: async () => permission,
    requestPermission: async () => {
      api.asked++;
      return permission;
    },
    ensureChannel: async () => {},
    scheduleDaily: async (n) => {
      scheduled.set(n.id, n);
    },
    listScheduledIds: async () => [...scheduled.keys()],
    cancel: async (id) => {
      scheduled.delete(id);
    },
  };
  return api;
}
