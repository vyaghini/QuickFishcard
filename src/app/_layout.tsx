import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, View } from 'react-native';

import { DATABASE_NAME, initializeDatabase } from '@/data/db';
import { AppServicesProvider } from '@/features/app/AppServices';
import { fontAssets } from '@/ui/fonts';
import { Gulp } from '@/ui/Gulp';
import { AppText } from '@/ui/components';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const [dbError, setDbError] = useState<Error | null>(null);

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  if (dbError) return <DatabaseError error={dbError} />;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase} onError={setDbError}>
        <AppServicesProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShown: false }} />
        </AppServicesProvider>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}

// Shown instead of a blank screen if the database cannot be opened or upgraded.
function DatabaseError({ error }: { error: Error }) {
  return (
    <View style={styles.error}>
      <Gulp pose="error" size={140} />
      <AppText variant="title">Gulp can&apos;t open its data</AppText>
      <AppText tone="muted" style={styles.center}>
        Please close the app and open it again. If this keeps happening, update the app.
      </AppText>
      <AppText variant="caption" tone="faint" style={styles.center}>
        {error.message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28 },
  center: { textAlign: 'center' },
});
