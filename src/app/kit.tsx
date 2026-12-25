import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Chip,
  Field,
  Group,
  Header,
  Row,
  Screen,
  Sheet,
  Stepper,
  Toast,
  Toggle,
} from '@/ui/components';
import { Gulp, type GulpPose } from '@/ui/Gulp';
import { SchemeOverrideProvider } from '@/ui/useTheme';

// Development-only preview of every kit component, in light and dark.
export default function KitPreview() {
  const [dark, setDark] = useState(false);
  return (
    <SchemeOverrideProvider scheme={dark ? 'dark' : 'light'}>
      <Preview dark={dark} onToggleDark={setDark} />
    </SchemeOverrideProvider>
  );
}

function Preview({ dark, onToggleDark }: { dark: boolean; onToggleDark: (v: boolean) => void }) {
  const [chip, setChip] = useState('Spanish');
  const [sound, setSound] = useState(true);
  const [meanings, setMeanings] = useState(2);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState(false);

  return (
    <Screen>
      <Header
        title="Kit preview"
        onBack={() => router.back()}
        right={<Toggle value={dark} onValueChange={onToggleDark} label="Dark mode" />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Section title="TEXT">
          <AppText variant="display">Display</AppText>
          <AppText variant="title">Title</AppText>
          <AppText variant="heading">Heading</AppText>
          <AppText>Body text for cards and lists.</AppText>
          <AppText variant="small" tone="muted">
            Small muted text
          </AppText>
          <AppText variant="label" tone="faint">
            Label
          </AppText>
        </Section>

        <Section title="GULP">
          <View style={styles.wrap}>
            {(['idle', 'hungry', 'happy', 'thinking', 'error'] as GulpPose[]).map((pose) => (
              <View key={pose} style={styles.pose}>
                <Gulp pose={pose} size={96} />
                <AppText variant="caption" tone="muted">
                  {pose}
                </AppText>
              </View>
            ))}
          </View>
        </Section>

        <Section title="BUTTONS">
          <Button label="PRACTICE" />
          <Button label="SAVE" variant="success" />
          <Button label="REMOVE" variant="danger" small />
          <Button label="ADD WORDS" variant="outline" />
          <Button label="DISABLED" disabled />
        </Section>

        <Section title="CHIPS">
          <View style={styles.wrap}>
            {['English', 'Spanish', 'French', 'Polish'].map((l) => (
              <Chip key={l} label={l} selected={chip === l} onPress={() => setChip(l)} />
            ))}
          </View>
        </Section>

        <Section title="SETTINGS ROWS">
          <Group title="CARDS">
            <Row
              label="Meanings per word"
              right={
                <Stepper value={meanings} onChange={setMeanings} min={1} max={5} label="Meanings" />
              }
            />
            <Row
              label="Sounds"
              right={<Toggle value={sound} onValueChange={setSound} label="Sounds" />}
            />
            <Row label="Daily goal" value="20 cards" onPress={() => {}} />
          </Group>
        </Section>

        <Section title="FIELDS">
          <Field placeholder="Type a word to feed Gulp" />
          <Field defaultValue="ephemeral" />
          <Field defaultValue="bad key" error="That key was rejected. Check it and try again." />
        </Section>

        <Section title="CARDS">
          <Card>
            <AppText variant="heading">aprovechar</AppText>
            <AppText variant="small" tone="muted">
              to take advantage of
            </AppText>
          </Card>
          <Card tone="danger">
            <AppText variant="heading">desahogarse</AppText>
            <AppText variant="small" tone="danger">
              Couldn&apos;t make this card
            </AppText>
          </Card>
        </Section>

        <Section title="DATABASE">
          <DbStatus />
        </Section>

        <Section title="OVERLAYS">
          <Button label="OPEN SHEET" variant="outline" small onPress={() => setSheet(true)} />
          <Button label="SHOW TOAST" variant="outline" small onPress={() => setToast(true)} />
        </Section>
      </ScrollView>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Sort by">
        <AppText tone="muted">Sheet content goes here.</AppText>
        <View style={styles.gap} />
        <Button label="CLOSE" onPress={() => setSheet(false)} small />
      </Sheet>
      <Toast
        visible={toast}
        message="Card removed"
        actionLabel="UNDO"
        onAction={() => setToast(false)}
      />
    </Screen>
  );
}

function DbStatus() {
  const db = useSQLiteContext();
  const [text, setText] = useState('reading...');
  useEffect(() => {
    (async () => {
      const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      const c = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM cards');
      const p = await db.getFirstAsync<{ xp: number }>('SELECT xp FROM progress');
      setText(`schema v${v?.user_version}, ${c?.n} cards, xp ${p?.xp}`);
    })().catch((e: unknown) => setText(`error: ${String(e)}`));
  }, [db]);
  return <AppText variant="small">{text}</AppText>;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="label" tone="faint">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 18, paddingBottom: 90, gap: 22 },
  section: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  gap: { height: 14 },
  pose: { alignItems: 'center', gap: 2 },
});
