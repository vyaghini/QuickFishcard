import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatTime12h, makeTime } from '@/domain/time';
import { AppText } from './AppText';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { Stepper } from './Stepper';

type Props = {
  visible: boolean;
  onClose: () => void;
  onPick: (time: string) => void; // "HH:MM", 24-hour
  title?: string;
  initial?: string;
};

// A small time picker built from steppers, so it needs no native date picker.
export function TimeSheet({
  visible,
  onClose,
  onPick,
  title = 'Add a time',
  initial = '09:00',
}: Props) {
  const [hour, setHour] = useState(Number(initial.slice(0, 2)));
  const [minute, setMinute] = useState(Number(initial.slice(3, 5)));
  const value = makeTime(hour, minute);

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <AppText variant="display" style={styles.preview}>
        {formatTime12h(value)}
      </AppText>
      <View style={styles.row}>
        <View style={styles.col}>
          <AppText variant="label" tone="faint">
            Hour
          </AppText>
          <Stepper value={hour} onChange={setHour} min={0} max={23} label="Hour" />
        </View>
        <View style={styles.col}>
          <AppText variant="label" tone="faint">
            Minute
          </AppText>
          <Stepper value={minute} onChange={setMinute} min={0} max={55} step={5} label="Minute" />
        </View>
      </View>
      <Button
        label="ADD"
        small
        onPress={() => {
          onPick(value);
          onClose();
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: { textAlign: 'center', marginBottom: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 18 },
  col: { alignItems: 'center', gap: 8 },
});
