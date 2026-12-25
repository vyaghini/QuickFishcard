import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useServices } from '@/features/app/AppServices';
import { AiError, PRESETS } from '@/services/ai';
import { AppText, Button, Field, Sheet } from '@/ui/components';
import { radii } from '@/ui/theme';
import { useTheme } from '@/ui/useTheme';
import { useSettings } from './useSettings';

type Props = { visible: boolean; onClose: () => void; canList: boolean };

// null means "not loaded yet" (shown as loading while the sheet is open).
type Listing = { status: 'ready'; models: string[] } | { status: 'error'; message: string } | null;

const MAX_SHOWN = 60;

function ModelRow({
  label,
  selected,
  onPress,
  hint,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  hint?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.row,
        {
          backgroundColor: selected ? colors.surfaceTint : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
    >
      <View style={styles.rowText}>
        <AppText variant="bodyStrong">{label}</AppText>
        {hint ? (
          <AppText variant="caption" tone="muted">
            {hint}
          </AppText>
        ) : null}
      </View>
      {selected ? (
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
  );
}

// Pick the model: the provider's default, one from the provider's list, or any name typed in.
export function ModelSheet({ visible, onClose, canList }: Props) {
  const { settings, set } = useSettings();
  const { listAiModels } = useServices();
  const preset = PRESETS[settings.aiProvider];
  const [listing, setListing] = useState<Listing>(null);
  const [search, setSearch] = useState('');
  const [typed, setTyped] = useState('');

  // Load the provider's list each time the sheet opens (needs a saved key).
  useEffect(() => {
    if (!visible || !canList) return;
    let cancelled = false;
    listAiModels()
      .then((models) => !cancelled && setListing({ status: 'ready', models }))
      .catch((e: unknown) => {
        if (!cancelled) {
          setListing({
            status: 'error',
            message: e instanceof AiError ? e.message : 'Could not load the list.',
          });
        }
      });
    return () => {
      cancelled = true;
      setListing(null); // so the next time the sheet opens it loads afresh
    };
  }, [visible, canList, listAiModels, settings.aiProvider]);

  const shown = useMemo(() => {
    if (listing?.status !== 'ready') return [];
    const q = search.trim().toLowerCase();
    return listing.models.filter((m) => m.toLowerCase().includes(q)).slice(0, MAX_SHOWN);
  }, [listing, search]);

  const choose = (model: string | null) => {
    void set('aiModel', model);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Model">
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.list}>
          <ModelRow
            label="Provider default"
            hint={preset.defaultModel}
            selected={settings.aiModel === null}
            onPress={() => choose(null)}
          />

          <AppText variant="label" tone="faint" style={styles.label}>
            Type a model name
          </AppText>
          <Field
            value={typed}
            onChangeText={setTyped}
            placeholder={preset.defaultModel}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Model name"
          />
          <Button
            label="USE THIS MODEL"
            small
            variant="outline"
            disabled={typed.trim().length === 0}
            onPress={() => choose(typed.trim())}
          />

          <AppText variant="label" tone="faint" style={styles.label}>
            From {preset.name}
          </AppText>
          {!canList ? (
            <AppText variant="small" tone="muted">
              Add your key to see the list.
            </AppText>
          ) : listing === null ? (
            <AppText variant="small" tone="muted">
              Loading models...
            </AppText>
          ) : listing.status === 'error' ? (
            <AppText variant="small" tone="muted">
              {listing.message} You can type a model name above.
            </AppText>
          ) : listing.status === 'ready' ? (
            <>
              <Field
                value={search}
                onChangeText={setSearch}
                placeholder="Search"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Search models"
              />
              {shown.map((m) => (
                <ModelRow
                  key={m}
                  label={m}
                  selected={settings.aiModel === m}
                  onPress={() => choose(m)}
                />
              ))}
              {shown.length === 0 ? (
                <AppText variant="small" tone="muted">
                  No models match.
                </AppText>
              ) : null}
            </>
          ) : null}
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 460 },
  list: { gap: 8, paddingBottom: 8 },
  label: { marginTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  rowText: { flex: 1 },
});
