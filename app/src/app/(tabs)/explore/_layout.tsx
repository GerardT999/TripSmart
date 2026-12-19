import { Stack } from 'expo-router';

import { Colors, Fonts } from '@/constants/theme';

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerTitle: '',
        headerBackButtonDisplayMode: 'minimal',
        headerTintColor: Colors.inkNavy,
        headerTitleStyle: { fontFamily: Fonts.bold },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: Colors.background },
        contentStyle: { backgroundColor: Colors.background },
      }}
    />
  );
}
