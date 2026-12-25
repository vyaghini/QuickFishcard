import { memo } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { palette } from './theme';

export type GulpPose = 'idle' | 'hungry' | 'happy' | 'thinking' | 'error';

type Props = {
  pose?: GulpPose;
  size?: number; // width in px; height follows the 200:180 artwork
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

const POSE_LABEL: Record<GulpPose, string> = {
  idle: 'Gulp',
  hungry: 'Gulp is hungry',
  happy: 'Gulp is happy',
  thinking: 'Gulp is thinking',
  error: 'Gulp is confused',
};

// Fixed artwork colors: the mascot looks the same in light and dark themes.
const MOUTH = '#8A2A1B';
const TONGUE = '#FF7A93';
const CHEEK = '#FF6B6B';
const EYE_WHITE = '#FFFFFF';
const PUPIL = '#16304F';
const SPARKLE = '#FFC93C';
const BUBBLE_FILL = '#EAF3FF';
const BUBBLE_LINE = '#9FB4CC';
const SWEAT = '#7FC8F8';

// The body is a circle centered at (105, 90), radius 72. The mouth is a wedge cut
// into it, opening to the right with the given half-angle in degrees.
const CX = 105;
const CY = 90;
const R = 72;

function wedgePath(halfAngleDeg: number): string {
  const a = (halfAngleDeg * Math.PI) / 180;
  const x = (CX + R * Math.cos(a)).toFixed(1);
  const top = (CY - R * Math.sin(a)).toFixed(1);
  const bottom = (CY + R * Math.sin(a)).toFixed(1);
  return `M${CX} ${CY} L${x} ${top} A${R} ${R} 0 0 1 ${x} ${bottom} Z`;
}

function Eye({ pose }: { pose: GulpPose }) {
  switch (pose) {
    case 'hungry':
      return (
        <>
          <Circle cx={96} cy={48} r={17} fill={EYE_WHITE} />
          <Circle cx={101} cy={52} r={8.5} fill={PUPIL} />
          <Circle cx={104} cy={48} r={3} fill={EYE_WHITE} />
        </>
      );
    case 'happy':
      return (
        <Path
          d="M84 52 Q100 34 116 52"
          fill="none"
          stroke={PUPIL}
          strokeWidth={6}
          strokeLinecap="round"
        />
      );
    case 'thinking':
      return (
        <>
          <Circle cx={102} cy={52} r={15} fill={EYE_WHITE} />
          <Circle cx={97} cy={46} r={7.5} fill={PUPIL} />
          <Circle cx={99} cy={43.5} r={2.5} fill={EYE_WHITE} />
        </>
      );
    case 'error':
      return (
        <>
          <Circle cx={102} cy={52} r={15} fill={EYE_WHITE} />
          <Circle cx={102} cy={53} r={4.5} fill={PUPIL} />
        </>
      );
    default:
      return (
        <>
          <Circle cx={102} cy={52} r={15} fill={EYE_WHITE} />
          <Circle cx={106} cy={54} r={7.5} fill={PUPIL} />
          <Circle cx={108} cy={51} r={2.5} fill={EYE_WHITE} />
        </>
      );
  }
}

function Mouth({ pose }: { pose: GulpPose }) {
  switch (pose) {
    case 'hungry':
      return (
        <>
          <Path d={wedgePath(38)} fill={MOUTH} />
          <Ellipse cx={142} cy={102} rx={15} ry={7} fill={TONGUE} />
        </>
      );
    case 'happy':
      return (
        <>
          <Path d={wedgePath(22)} fill={MOUTH} />
          <Ellipse cx={142} cy={99} rx={12} ry={5} fill={TONGUE} />
        </>
      );
    case 'error':
      return (
        <Path
          d="M122 112 Q132 102 142 112 T162 112"
          fill="none"
          stroke={MOUTH}
          strokeWidth={6}
          strokeLinecap="round"
        />
      );
    default:
      return <Path d={wedgePath(6)} fill={MOUTH} />;
  }
}

function Extras({ pose }: { pose: GulpPose }) {
  if (pose === 'happy') {
    return (
      <>
        <Path d="M12 20 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" fill={SPARKLE} />
        <Path d="M172 12 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill={SPARKLE} />
      </>
    );
  }
  if (pose === 'thinking') {
    return (
      <>
        <Circle cx={150} cy={26} r={4} fill={BUBBLE_FILL} stroke={BUBBLE_LINE} strokeWidth={2} />
        <Circle cx={164} cy={16} r={6} fill={BUBBLE_FILL} stroke={BUBBLE_LINE} strokeWidth={2} />
        <Circle cx={184} cy={10} r={9} fill={BUBBLE_FILL} stroke={BUBBLE_LINE} strokeWidth={2} />
      </>
    );
  }
  if (pose === 'error') {
    return <Path d="M62 30 Q54 46 62 52 Q70 46 62 30Z" fill={SWEAT} />;
  }
  return null;
}

function GulpBase({ pose = 'idle', size = 160, style, accessibilityLabel }: Props) {
  return (
    <Svg
      width={size}
      height={Math.round(size * 0.9)}
      viewBox="0 0 200 180"
      style={style}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? POSE_LABEL[pose]}
    >
      <G>
        <Extras pose={pose} />
        <Path d="M36 90 L4 58 Q-4 90 4 122Z" fill={palette.orangeDark} />
        <Path d="M80 24 Q100 0 124 22Z" fill={palette.orangeDark} />
        <Circle cx={CX} cy={CY} r={R} fill={palette.orange} />
        <Mouth pose={pose} />
        <Circle cx={78} cy={102} r={9} fill={CHEEK} opacity={0.5} />
        <Eye pose={pose} />
      </G>
    </Svg>
  );
}

export const Gulp = memo(GulpBase);
