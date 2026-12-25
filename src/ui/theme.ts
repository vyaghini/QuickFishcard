// Single source of truth for colors, type, spacing and radii.
// Values come from the screens in design/mockups/. Screens and kit components
// read these tokens; they never hard-code colors.

export const palette = {
  blue: '#2F8CFF',
  blueDark: '#1E66C2',
  green: '#34C77B',
  greenDark: '#1F9A58',
  red: '#FF6B6B',
  redDark: '#C94A4A',
  redText: '#E04848',
  yellow: '#FFC93C',
  orange: '#FF8A3D',
  orangeDark: '#E0601A',
  flame: '#FF6F2C',
  white: '#FFFFFF',
} as const;

export type ColorTokens = {
  // Backgrounds (screens use a vertical gradient: top, middle, bottom)
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  surface: string;
  surfaceTint: string; // light blue chip / selected background
  // Text
  text: string;
  textMuted: string;
  textFaint: string;
  textOnColor: string;
  // Lines and the flat "3D" bottom edge used by cards and buttons
  border: string;
  // Actions and states
  primary: string;
  primaryEdge: string;
  success: string;
  successEdge: string;
  danger: string;
  dangerEdge: string;
  dangerText: string;
  dangerSurface: string;
  warning: string; // XP bar, sparkles
  noteSurface: string; // yellow info box
  noteText: string;
  overlay: string;
  // Brand
  brand: string; // Gulp's orange
  brandDark: string;
  flame: string; // streak
};

export const lightColors: ColorTokens = {
  bgTop: '#CFF0FF',
  bgMid: '#EAF8FF',
  bgBottom: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceTint: '#EAF3FF',
  text: '#16304F',
  textMuted: '#5A7592',
  textFaint: '#8CA2B8',
  textOnColor: '#FFFFFF',
  border: '#CFE3F2',
  primary: palette.blue,
  primaryEdge: palette.blueDark,
  success: palette.green,
  successEdge: palette.greenDark,
  danger: palette.red,
  dangerEdge: palette.redDark,
  dangerText: palette.redText,
  dangerSurface: '#FFF1F1',
  warning: palette.yellow,
  noteSurface: '#FFF6DC',
  noteText: '#7A5A00',
  overlay: 'rgba(22, 48, 79, 0.45)',
  brand: palette.orange,
  brandDark: palette.orangeDark,
  flame: palette.flame,
};

export const darkColors: ColorTokens = {
  bgTop: '#0E1A2B',
  bgMid: '#12233A',
  bgBottom: '#16294A',
  surface: '#1B3050',
  surfaceTint: '#223C63',
  text: '#EAF3FF',
  textMuted: '#9FB4CC',
  textFaint: '#6F86A3',
  textOnColor: '#FFFFFF',
  border: '#2A4468',
  primary: palette.blue,
  primaryEdge: palette.blueDark,
  success: palette.green,
  successEdge: palette.greenDark,
  danger: palette.red,
  dangerEdge: palette.redDark,
  dangerText: '#FF8A8A',
  dangerSurface: '#3A2230',
  warning: palette.yellow,
  noteSurface: '#3A3320',
  noteText: '#F2D78A',
  overlay: 'rgba(0, 0, 0, 0.6)',
  brand: palette.orange,
  brandDark: palette.orangeDark,
  flame: palette.flame,
};

// Android needs one font family per weight, so weights map to family names.
export const fontFamily = {
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
} as const;

export type TextStyleToken = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
  textTransform?: 'uppercase';
};

export const typography = {
  display: { fontFamily: fontFamily.black, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fontFamily.black, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: fontFamily.black, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.black, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 17 },
  label: {
    fontFamily: fontFamily.black,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  button: { fontFamily: fontFamily.black, fontSize: 19, lineHeight: 24, letterSpacing: 0.5 },
} as const satisfies Record<string, TextStyleToken>;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 28 } as const;

export const radii = { sm: 12, md: 16, lg: 20, xl: 28, pill: 999 } as const;

// Height of the flat colored edge under buttons and cards (the "3D" look).
export const edgeHeight = { card: 3, button: 5 } as const;

export type Theme = {
  scheme: 'light' | 'dark';
  colors: ColorTokens;
  typography: typeof typography;
  spacing: typeof spacing;
  radii: typeof radii;
  edgeHeight: typeof edgeHeight;
};

export function getTheme(scheme: 'light' | 'dark'): Theme {
  return {
    scheme,
    colors: scheme === 'dark' ? darkColors : lightColors,
    typography,
    spacing,
    radii,
    edgeHeight,
  };
}
