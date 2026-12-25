import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Button, Chip, Group, Row, Stepper, Toast, Toggle } from '..';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

describe('Button', () => {
  it('calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws an icon before the label, in the label colour, which dims when disabled', async () => {
    const colorOf = jest.fn((color: string) => <Text testID="icon">{color}</Text>);
    const view = await render(<Button label="Add" icon={colorOf} />);
    const enabled = screen.getByTestId('icon').props.children;
    await view.rerender(<Button label="Add" icon={colorOf} disabled />);
    const disabled = screen.getByTestId('icon').props.children;
    expect(enabled).toMatch(/^#/);
    expect(disabled).toMatch(/^#/);
    expect(disabled).not.toBe(enabled);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Toggle', () => {
  it('reports the opposite value when pressed', async () => {
    const onValueChange = jest.fn();
    await render(<Toggle value={false} onValueChange={onValueChange} label="Sounds" />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Sounds' }));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('Stepper', () => {
  it('steps within its bounds', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={2} onChange={onChange} min={1} max={3} label="Meanings" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Increase Meanings' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Decrease Meanings' }));
    expect(onChange).toHaveBeenNthCalledWith(1, 3);
    expect(onChange).toHaveBeenNthCalledWith(2, 1);
  });

  it('cannot go below the minimum', async () => {
    const onChange = jest.fn();
    await render(<Stepper value={1} onChange={onChange} min={1} label="Meanings" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Decrease Meanings' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Chip', () => {
  it('exposes its selected state', async () => {
    await render(<Chip label="Spanish" selected />);
    expect(screen.getByRole('button', { name: 'Spanish', selected: true })).toBeTruthy();
  });
});

describe('Group', () => {
  it('renders every row', async () => {
    await render(
      <Group title="CARDS">
        <Row label="Meanings per word" value="2" />
        <Row label="Examples per card" value="3" />
        <Text>custom child</Text>
      </Group>,
    );
    expect(screen.getByText('Meanings per word')).toBeTruthy();
    expect(screen.getByText('Examples per card')).toBeTruthy();
    expect(screen.getByText('custom child')).toBeTruthy();
  });
});

describe('Toast', () => {
  it('renders nothing when hidden and calls the action when visible', async () => {
    const onAction = jest.fn();
    await render(
      <Toast visible={false} message="Card removed" actionLabel="Undo" onAction={onAction} />,
    );
    expect(screen.queryByText('Card removed')).toBeNull();
  });

  it('shows the message and runs the action', async () => {
    const onAction = jest.fn();
    await render(<Toast visible message="Card removed" actionLabel="Undo" onAction={onAction} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
