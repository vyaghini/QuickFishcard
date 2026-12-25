import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { languageName, type LanguageCode } from '@/domain/languages';
import { useServices } from '@/features/app/AppServices';
import { SAMPLE_TEXT, type VoiceOption } from '@/services/speech';
import { AppText, Button, Sheet, SpeakerButton } from '@/ui/components';
import { radii } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';

type Props = {
  visible: boolean;
  onClose: () => void;
  language: LanguageCode;
  /** The identifier of the chosen voice, or undefined for automatic. */
  chosen: string | undefined;
  /** Called with a voice identifier, or null for automatic. */
  onPick: (voice: string | null) => void;
};

// The voices the phone has for the language being learned, best first, to listen to and pick from.
export function VoiceSheet({ visible, onClose, language, chosen, onPick }: Props) {
  const { speaker } = useServices();
  const { colors } = useTheme();
  const [voices, setVoices] = useState<VoiceOption[] | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    speaker.voicesFor(language, 5).then((list) => {
      if (!cancelled) setVoices(list);
    });
    return () => {
      cancelled = true;
      speaker.stop();
    };
  }, [visible, language, speaker]);

  const hear = (voice: string | null) => void speaker.speak(SAMPLE_TEXT[language], language, voice);
  const pick = (voice: string | null) => {
    onPick(voice);
    hear(voice);
  };

  const rows: (VoiceOption & { value: string | null })[] = [
    {
      id: 'auto',
      value: null,
      label: 'Automatic',
      detail: 'Gulp picks the best voice it finds',
    },
    ...(voices ?? []).map((v) => ({ ...v, value: v.id })),
  ];
  const selected = (value: string | null) =>
    value === null ? !chosen || !(voices ?? []).some((v) => v.id === chosen) : value === chosen;

  return (
    <Sheet visible={visible} onClose={onClose} title={`Voice for ${languageName(language)}`}>
      <View style={styles.list}>
        {rows.map((row) => {
          const on = selected(row.value);
          return (
            <View
              key={row.id}
              style={[
                styles.row,
                {
                  backgroundColor: on ? colors.surfaceTint : colors.surface,
                  borderColor: on ? colors.primary : colors.border,
                },
              ]}
            >
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={`${row.label}. ${row.detail}`}
                accessibilityState={{ selected: on }}
                onPress={() => pick(row.value)}
                style={styles.pick}
              >
                <View style={styles.text}>
                  <AppText variant="bodyStrong">{row.label}</AppText>
                  <AppText variant="caption" tone="muted">
                    {row.detail}
                  </AppText>
                </View>
                {on ? (
                  <Svg
                    width={20}
                    height={20}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={colors.primary}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <Path d="M5 12l5 5 9-10" />
                  </Svg>
                ) : null}
              </Pressable>
              <SpeakerButton
                size={38}
                label={`Hear ${row.label}`}
                onPress={() => hear(row.value)}
              />
            </View>
          );
        })}
      </View>
      {voices !== null && voices.length === 0 ? (
        <AppText variant="caption" tone="muted" style={styles.hint}>
          No {languageName(language)} voice is installed on this phone. You can add one in the
          phone&apos;s text-to-speech settings.
        </AppText>
      ) : null}
      <Button label="DONE" small onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderRadius: radii.md,
    paddingRight: 8,
  },
  pick: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingVertical: 10,
  },
  text: { flex: 1 },
  hint: { marginBottom: 12 },
});
