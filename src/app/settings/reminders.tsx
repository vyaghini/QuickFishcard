import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { formatTime12h, toggleTime } from '@/domain/time';
import { useServices } from '@/features/app/AppServices';
import { useReminderActions } from '@/features/settings/useReminderActions';
import { useSettings } from '@/features/settings/useSettings';
import type { PermissionState } from '@/services/notifications';
import { Gulp } from '@/ui/Gulp';
import {
  AppText,
  Button,
  Card,
  Group,
  Header,
  Row,
  Screen,
  TextButton,
  TimeSheet,
  Toggle,
} from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

export default function RemindersSettings() {
  const { colors } = useTheme();
  const { reminders } = useServices();
  const { settings, set } = useSettings();
  const { turnOn, turnOff } = useReminderActions();
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const [adding, setAdding] = useState(false);

  const refreshPermission = useCallback(
    () => reminders.permission().then(setPermission),
    [reminders],
  );
  useEffect(() => {
    void refreshPermission();
  }, [refreshPermission]);

  const onToggle = async (on: boolean) => {
    if (on) await turnOn();
    else await turnOff();
    await refreshPermission();
  };

  const blocked = permission !== null && !permission.granted && !permission.canAskAgain;
  const denied =
    settings.remindersEnabled === false &&
    permission !== null &&
    !permission.granted &&
    !permission.canAskAgain;
  const times = settings.reminderTimes;

  return (
    <Screen>
      <Header title="Reminders" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Group>
          <Row
            label="Daily reminders"
            right={
              <Toggle
                value={settings.remindersEnabled}
                onValueChange={onToggle}
                label="Daily reminders"
              />
            }
          />
        </Group>

        {blocked ? (
          <Card tone="danger">
            <AppText variant="bodyStrong">Notifications are blocked</AppText>
            <AppText variant="small" tone="muted" style={styles.blockedText}>
              Allow notifications for Gulp in your phone&apos;s settings to get reminders.
            </AppText>
            <Button
              label="OPEN SETTINGS"
              small
              variant="outline"
              onPress={() => void Linking.openSettings()}
            />
          </Card>
        ) : null}

        <AppText variant="label" tone="faint">
          Times
        </AppText>
        {times.length > 0 ? (
          <Group>
            {times.map((t) => (
              <Row
                key={t}
                label={formatTime12h(t)}
                right={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${formatTime12h(t)}`}
                    onPress={() => void set('reminderTimes', toggleTime(times, t))}
                    hitSlop={8}
                  >
                    <Svg
                      width={26}
                      height={26}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={colors.danger}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                    >
                      <Circle cx={12} cy={12} r={9} />
                      <Path d="M8 12h8" />
                    </Svg>
                  </Pressable>
                }
              />
            ))}
          </Group>
        ) : (
          <AppText variant="small" tone="muted">
            No times yet. Add one to start getting reminders.
          </AppText>
        )}
        <TextButton label="+ Add a time" tone="primary" onPress={() => setAdding(true)} />

        <AppText variant="label" tone="faint">
          Preview
        </AppText>
        <Card>
          <View style={styles.previewRow}>
            <View style={[styles.previewIcon, { backgroundColor: colors.bgMid }]}>
              <Gulp pose="idle" size={34} />
            </View>
            <View style={styles.previewText}>
              <AppText variant="bodyStrong">Gulp</AppText>
              <AppText variant="small" tone="muted">
                Gulp is hungry! A quick practice keeps your streak going.
              </AppText>
            </View>
          </View>
        </Card>

        {permission?.granted && !denied ? (
          <AppText variant="small" style={{ color: colors.successEdge }}>
            Notifications are allowed
          </AppText>
        ) : null}
      </ScrollView>

      <TimeSheet
        visible={adding}
        onClose={() => setAdding(false)}
        title="Add a reminder time"
        onPick={(t) => {
          if (!times.includes(t)) void set('reminderTimes', toggleTime(times, t));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 16, paddingBottom: 40, gap: 10 },
  blockedText: { marginVertical: 6 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  previewIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewText: { flex: 1 },
});
