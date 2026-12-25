import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { CardFilter } from '@/data/repositories';
import type { Card as CardType } from '@/domain/types';
import { rowStatus } from '@/features/cards/rowStatus';
import {
  directionText,
  nextSort,
  shortSortLabel,
  SORT_KEYS,
  SORT_TITLE,
  DEFAULT_DIRECTION,
} from '@/features/cards/sortOptions';
import { useCardList } from '@/features/cards/useCardList';
import { Gulp } from '@/ui/Gulp';
import { PlusIcon } from '@/ui/icons';
import {
  AppText,
  Button,
  Card,
  Chip,
  Field,
  Header,
  Screen,
  Sheet,
  SwipeToRemove,
  Toast,
  removeAccessibility,
} from '@/ui/components';
import { useTheme } from '@/ui/useTheme';

const FILTERS: { key: CardFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'due', label: 'Due' },
  { key: 'new', label: 'New' },
  { key: 'problems', label: 'Problems' },
];

function Row({
  card,
  now,
  onOpen,
  onRemove,
  onRetry,
}: {
  card: CardType;
  now: number;
  onOpen: () => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const { colors } = useTheme();
  const status = rowStatus(card, now);
  const failed = status.kind === 'failed';
  const subtitle = failed
    ? status.label
    : status.kind === 'making'
      ? '…'
      : card.meanings.map((m) => m.text).join('; ');
  const chipColors = {
    due: { bg: colors.surfaceTint, fg: colors.primary },
    later: { bg: colors.surfaceTint, fg: colors.textMuted },
    new: { bg: '#FFF4CC', fg: '#8A6400' },
    making: { bg: colors.surfaceTint, fg: colors.textMuted },
  } as const;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.word}, ${failed ? 'failed' : status.label}`}
      onPress={onOpen}
      {...removeAccessibility(`Remove ${card.word}`, onRemove)}
    >
      <Card tone={failed ? 'danger' : 'surface'} style={styles.row}>
        <View style={styles.rowText}>
          <AppText variant="heading">{card.word}</AppText>
          <AppText
            variant="caption"
            tone={failed ? 'danger' : 'muted'}
            numberOfLines={failed ? 3 : 1}
          >
            {subtitle}
          </AppText>
        </View>
        {failed ? (
          <View style={styles.retry}>
            <Button label="RETRY" small variant="danger" onPress={onRetry} />
          </View>
        ) : (
          <View
            style={[
              styles.chip,
              { backgroundColor: chipColors[status.kind as keyof typeof chipColors].bg },
            ]}
          >
            <AppText
              variant="caption"
              style={{
                color: chipColors[status.kind as keyof typeof chipColors].fg,
                fontWeight: '800',
              }}
            >
              {status.label}
            </AppText>
          </View>
        )}
      </Card>
    </Pressable>
  );
}

export default function MyCards() {
  const { colors } = useTheme();
  const list = useCardList();
  const [sorting, setSorting] = useState(false);
  const total = list.counts?.all ?? 0;
  const empty = list.cards !== null && list.cards.length === 0;
  const nothingAtAll = empty && total === 0;

  return (
    <Screen>
      <Header
        title="My cards"
        onBack={() => router.back()}
        right={
          <AppText variant="bodyStrong" tone="muted">
            {total === 1 ? '1 card' : `${total} cards`}
          </AppText>
        }
      />

      <View style={styles.searchRow}>
        <View style={styles.flex}>
          <Field
            value={list.search}
            onChangeText={list.setSearch}
            placeholder="Search"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search cards"
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sort: ${shortSortLabel(list.sort.key, list.sort.direction)}`}
          onPress={() => setSorting(true)}
          style={[styles.sort, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Svg
            width={18}
            height={18}
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors.primary}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <Path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
          </Svg>
          <AppText variant="bodyStrong">
            {shortSortLabel(list.sort.key, list.sort.direction)}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.chips}>
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={`${f.label} ${list.counts?.[f.key === 'all' ? 'all' : f.key] ?? 0}`}
            selected={list.filter === f.key}
            onPress={() => list.setFilter(f.key)}
          />
        ))}
      </View>

      {nothingAtAll ? (
        <View style={styles.empty}>
          <Gulp pose="idle" size={130} />
          <AppText variant="title">Nothing here yet</AppText>
          <AppText tone="muted" style={styles.center}>
            Add some words and Gulp will make your cards.
          </AppText>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {list.cards?.map((card) => (
            <SwipeToRemove key={card.id} onRemove={() => void list.remove(card)}>
              <Row
                card={card}
                now={list.now}
                onOpen={() => router.push(`/cards/${card.id}`)}
                onRemove={() => void list.remove(card)}
                onRetry={() => void list.retry(card.id)}
              />
            </SwipeToRemove>
          ))}
          {empty ? (
            <AppText tone="muted" style={styles.center}>
              No cards match.
            </AppText>
          ) : null}
        </ScrollView>
      )}

      <Button
        label="ADD WORDS"
        icon={(color) => <PlusIcon color={color} size={22} />}
        onPress={() => router.push('/add')}
      />

      <Sheet visible={sorting} onClose={() => setSorting(false)} title="Sort by">
        <View style={styles.sortList}>
          {SORT_KEYS.map((key) => {
            const selected = list.sort.key === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityLabel={SORT_TITLE[key]}
                accessibilityState={{ selected }}
                onPress={() => {
                  const next = nextSort(list.sort, key);
                  list.setSort(next.key, next.direction);
                  if (!selected) setSorting(false); // choosing another sort closes the sheet; the same one reverses
                }}
                style={[
                  styles.sortRow,
                  {
                    backgroundColor: selected ? colors.surfaceTint : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{SORT_TITLE[key]}</AppText>
                  <AppText variant="caption" tone="muted">
                    {directionText(key, selected ? list.sort.direction : DEFAULT_DIRECTION[key])}
                  </AppText>
                </View>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="caption" tone="faint" style={styles.center}>
          Tap the selected option again to reverse it
        </AppText>
      </Sheet>

      <Toast
        visible={list.canUndo || list.undoFailed}
        message={list.undoFailed ? "Couldn't undo: that word was added again." : 'Card removed'}
        actionLabel={list.canUndo ? 'UNDO' : undefined}
        onAction={() => void list.undo()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 14 },
  sort: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 12,
    height: 52,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  list: { paddingTop: 12, paddingBottom: 12, gap: 9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
  rowText: { flex: 1 },
  chip: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4 },
  retry: { width: 96 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  center: { textAlign: 'center' },
  sortList: { gap: 9, marginBottom: 12 },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
