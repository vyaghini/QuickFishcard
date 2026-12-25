import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { getTheme, type Theme } from './theme';

type Scheme = 'light' | 'dark';

// Lets a screen force light or dark (used by the kit preview). Normally unset.
const SchemeOverride = createContext<Scheme | null>(null);

export function SchemeOverrideProvider({
  scheme,
  children,
}: {
  scheme: Scheme;
  children: ReactNode;
}) {
  return createElement(SchemeOverride.Provider, { value: scheme }, children);
}

export function useTheme(): Theme {
  const override = useContext(SchemeOverride);
  const system = useColorScheme();
  return getTheme(override ?? (system === 'dark' ? 'dark' : 'light'));
}
