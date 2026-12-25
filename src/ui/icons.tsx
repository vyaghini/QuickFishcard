import Svg, { Path } from 'react-native-svg';

type IconProps = { color: string; size?: number };

// The "+" on buttons that add something (the quick-add ADD, ADD WORDS).
export function PlusIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d="M12 5v14M5 12h14" stroke={color} strokeWidth={3.5} strokeLinecap="round" />
    </Svg>
  );
}

// The AI sparkle on GENERATE CARDS.
export function SparkleIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color} accessible={false}>
      <Path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" />
    </Svg>
  );
}
