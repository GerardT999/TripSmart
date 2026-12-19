import {
  RedHatDisplay_400Regular,
  RedHatDisplay_500Medium,
  RedHatDisplay_700Bold,
  RedHatDisplay_900Black,
  useFonts,
} from '@expo-google-fonts/red-hat-display';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors, Fonts } from '@/constants/theme';
import { PushRegistrar } from '@/components/PushRegistrar';
import { SyncErrorToast } from '@/components/SyncErrorToast';
import { AppStoreProvider } from '@/state/AppStore';

SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.passBlue,
    background: Colors.background,
    card: Colors.stubWhite,
    text: Colors.inkNavy,
    border: Colors.border,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    RedHatDisplay_400Regular,
    RedHatDisplay_500Medium,
    RedHatDisplay_700Bold,
    RedHatDisplay_900Black,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // Keep the native splash up until fonts are ready (or failed: then system fonts are used).
  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <AppStoreProvider>
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTintColor: Colors.inkNavy,
          headerTitleStyle: { fontFamily: Fonts.bold },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: Colors.background },
          contentStyle: { backgroundColor: Colors.background },
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="attraction/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="currency" options={{ headerShown: false }} />
      </Stack>
      <SyncErrorToast />
      <PushRegistrar />
    </ThemeProvider>
    </AppStoreProvider>
  );
}
