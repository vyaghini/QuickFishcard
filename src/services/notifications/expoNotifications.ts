import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { NotificationsApi, PermissionState } from './types';

const CHANNEL_ID = 'reminders';

const toState = (p: Notifications.NotificationPermissionsStatus): PermissionState => ({
  granted: p.granted,
  canAskAgain: p.canAskAgain,
});

export class ExpoNotifications implements NotificationsApi {
  async getPermission() {
    return toState(await Notifications.getPermissionsAsync());
  }

  async requestPermission() {
    return toState(await Notifications.requestPermissionsAsync());
  }

  async ensureChannel() {
    if (Platform.OS !== 'android') return;
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Daily reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }

  async scheduleDaily(n: {
    id: string;
    hour: number;
    minute: number;
    title: string;
    body: string;
  }) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: n.hour,
        minute: n.minute,
        channelId: CHANNEL_ID,
      },
    });
  }

  async listScheduledIds() {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.map((n) => n.identifier);
  }

  async cancel(id: string) {
    await Notifications.cancelScheduledNotificationAsync(id);
  }
}
