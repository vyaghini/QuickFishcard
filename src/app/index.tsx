import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { goalCaption, homeSummary } from '@/features/home/homeSummary';
import { QuickAddBar } from '@/features/home/QuickAddBar';
import { GoalRing, StreakPill, XpBar } from '@/features/home/parts';
import { useHomeData } from '@/features/home/useHomeData';
import { useAiKey } from '@/features/settings/useAiKey';
import { useSettings } from '@/features/settings/useSettings';
import { ChompingGulp } from '@/ui/ChompingGulp';
import { AppText, Button, Card, Screen, TextButton } from '@/ui/components';
import { CardsIcon, PlusIcon, SettingsIcon } from '@/ui/icons';
import { useTheme } from '@/ui/useTheme';

export default function HomeScreen() {
  const { settings } = useSettings();
  const { data, celebrations } = useHomeData();
  const { hasKey } = useAiKey(settings.aiProvider);
  const [chomps, setChomps] = useState(0);
  const { colors } = useTheme();
  if (!settings.onboardingDone) return <Redirect href="/onboarding" />;

  const summary = data
    ? homeSummary({
        progress: data.progress,
        counts: data.counts,
        dailyGoal: settings.dailyGoalCards,
        today: data.today,
        newAllowance: data.newAllowance,
      })
    : null;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <StreakPill days={summary?.streak ?? 0} />
          <XpBar
            level={summary?.level.level ?? 1}
            xpIntoLevel={summary?.level.xpIntoLevel ?? 0}
            xpForNextLevel={summary?.level.xpForNextLevel ?? 100}
            progress={summary?.level.progress ?? 0}
          />
        </View>

        {hasKey === false ? (
          <Card style={styles.setup}>
            <AppText variant="bodyStrong">Add your AI key so Gulp can make cards.</AppText>
            <Button label="ADD KEY" small onPress={() => router.push('/settings/ai')} />
          </Card>
        ) : null}

        <View style={styles.center}>
          <ChompingGulp
            pose={summary?.pose ?? 'idle'}
            size={150}
            chompKey={chomps + celebrations}
          />
          <AppText variant="title">{summary?.headline ?? ' '}</AppText>
          <AppText tone="muted" style={styles.subline}>
            {summary?.subline ?? ' '}
          </AppText>
        </View>

        <QuickAddBar onAdded={() => setChomps((n) => n + 1)} />

        {summary ? (
          <Card style={styles.goal}>
            <View style={styles.goalRow}>
              <GoalRing
                done={summary.goal.done}
                goal={summary.goal.goal}
                fraction={summary.goal.fraction}
              />
              <View style={styles.goalText}>
                <AppText variant="heading">Daily goal</AppText>
                <AppText variant="small" tone="muted">
                  {goalCaption(summary.goal)}
                </AppText>
              </View>
            </View>
          </Card>
        ) : null}

        <View style={styles.buttons}>
          <Button
            label={
              summary && summary.practiceCount > 0
                ? `PRACTICE  ${summary.practiceCount}`
                : 'PRACTICE'
            }
            disabled={!summary || summary.practiceCount === 0}
            onPress={() => router.push('/practice')}
          />
          <Button
            label="ADD WORDS"
            variant="outline"
            icon={() => <PlusIcon color={colors.brand} size={24} />}
            onPress={() => router.push('/add')}
          />
        </View>

        <View style={styles.links}>
          <TextButton
            label="My cards"
            icon={(color) => <CardsIcon color={color} />}
            onPress={() => router.push('/cards')}
          />
          <TextButton
            label="Settings"
            icon={(color) => <SettingsIcon color={color} />}
            onPress={() => router.push('/settings')}
          />
        </View>
        {__DEV__ ? (
          <Button label="KIT PREVIEW" variant="outline" small onPress={() => router.push('/kit')} />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  setup: { marginTop: 12, gap: 10 },
  // minHeight keeps the fish and its text from overlapping what is below on short screens
  center: { flex: 1, minHeight: 270, alignItems: 'center', justifyContent: 'center', gap: 4 },
  subline: { textAlign: 'center', paddingHorizontal: 12 },
  goal: { marginBottom: 14 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  goalText: { flex: 1 },
  buttons: { gap: 10 },
  links: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 6 },
});
