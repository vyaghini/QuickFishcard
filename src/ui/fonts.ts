import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from '@expo-google-fonts/nunito';

import { fontFamily } from './theme';

// Passed to useFonts() in the root layout. Keys must match theme.fontFamily values.
export const fontAssets = {
  [fontFamily.semibold]: Nunito_600SemiBold,
  [fontFamily.bold]: Nunito_700Bold,
  [fontFamily.extrabold]: Nunito_800ExtraBold,
  [fontFamily.black]: Nunito_900Black,
};
