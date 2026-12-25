import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatTime12h, toggleTime } from '@/domain/time';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { useReminderActions } from '@/features/settings/useReminderActions';
import { useSettings } from '@/features/settings/useSettings';
import { Gulp } from '@/ui/Gulp';
import { AppText, Button, Card, Chip, TextButton, TimeSheet } from '@/ui/components';
import { edgeHeight, radii } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';

const GOALS = [
  { cards: 10, name: 'Relaxed' },
  { cards: 20, name: 'Steady' },
  { cards: 30, name: 'Serious' },
];
const SUGGESTED_TIMES = ['08:00', '13:00', '20:30'];

export default function Goal() {
  const { colors } = useTheme();
  const { settings, set } = useSettings();
  const { turnOn } = useReminderActions();
  const [picking, setPicking] = useState(false);

  const finish = async (saveChoices: boolean) => {
    // Reminders are switched on here, which is when the phone asks for permission.
    if (saveChoices && settings.reminderTimes.length > 0) await turnOn();
    await set('onboardingDone', true);
    router.replace('/');
  };

  // Times the user added by hand show up as chips next to the suggested ones.
  const times = [...new Set([...SUGGESTED_TIMES, ...settings.reminderTimes])].sort();

  return (
    <OnboardingFrame
      step={5}
      footer={
        <>
          <Button label="FINISH" variant="success" onPress={() => finish(true)} />
          <TextButton label="Skip for now" onPress={() => finish(false)} />
        </>
      }
    >
      <AppText variant="display">Set a daily goal</AppText>
      <AppText tone="muted" style={styles.subtitle}>
        How many cards do you want to review each day?
      </AppText>

      <View style={styles.goals}>
        {GOALS.map((g) => {
          const on = settings.dailyGoalCards === g.cards;
          return (
            <Pressable
              key={g.cards}
              accessibilityRole="radio"
              accessibilityLabel={`${g.cards} cards a day, ${g.name}`}
              accessibilityState={{ selected: on }}
              onPress={() => void set('dailyGoalCards', g.cards)}
              style={[
                styles.goal,
                {
                  backgroundColor: on ? colors.primary : colors.surface,
                  borderBottomColor: on ? colors.primaryEdge : colors.border,
                },
              ]}
            >
              <AppText variant="display" tone={on ? 'onColor' : 'default'}>
                {String(g.cards)}
              </AppText>
              <AppText variant="caption" tone={on ? 'onColor' : 'muted'}>
                {g.name}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <AppText variant="label" tone="faint" style={styles.label}>
        Remind me
      </AppText>
      <View style={styles.chips}>
        {times.map((t) => (
          <Chip
            key={t}
            label={formatTime12h(t)}
            selected={settings.reminderTimes.includes(t)}
            onPress={() => void set('reminderTimes', toggleTime(settings.reminderTimes, t))}
          />
        ))}
        <Chip label="+ Custom" onPress={() => setPicking(true)} />
      </View>

      <Card style={styles.preview}>
        <View style={styles.previewRow}>
          <View style={[styles.previewIcon, { backgroundColor: colors.bgMid }]}>
            <Gulp pose="idle" size={34} />
          </View>
          <View>
            <AppText variant="bodyStrong">Gulp</AppText>
            <AppText variant="small" tone="muted">
              Gulp is hungry for 12 words!
            </AppText>
          </View>
        </View>
      </Card>

      <TimeSheet
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(t) => {
          if (!settings.reminderTimes.includes(t)) {
            void set('reminderTimes', toggleTime(settings.reminderTimes, t));
          }
        }}
      />
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: 8 },
  goals: { flexDirection: 'row', gap: 10, marginTop: 20 },
  goal: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radii.lg,
    borderBottomWidth: edgeHeight.button,
  },
  label: { marginTop: 22, marginBottom: 8, marginLeft: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  preview: { marginTop: 16 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  previewIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
