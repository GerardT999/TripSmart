import { router } from 'expo-router';
import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';
import { useAppStore } from '@/state/AppStore';

const DOTTED_MAP = require('@/assets/images/dotted-map.png');

/**
 * Screen 1: Splash. Decides where to go: first launch -> Onboarding, signed out -> Login,
 * signed in -> Home. In live mode it waits until the saved Parse session has been checked.
 */
export default function SplashRoute() {
  const { state } = useAppStore();

  useEffect(() => {
    if (!state.ready) return;
    const timer = setTimeout(() => {
      if (!state.onboardingSeen) router.replace('/onboarding');
      else if (!state.user) router.replace('/login');
      else router.replace('/home');
    }, 900);
    return () => clearTimeout(timer);
  }, [state.ready, state.onboardingSeen, state.user]);

  return (
    <View style={styles.container} accessibilityLabel="TripSmart is starting">
      <Image source={DOTTED_MAP} style={styles.map} resizeMode="contain" accessibilityElementsHidden />
      <Text style={styles.logo}>TripSmart</Text>
      <Text style={styles.tagline}>YOUR TRIP PASS</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.passBlue, alignItems: 'center', justifyContent: 'center', gap: 8 },
  map: { position: 'absolute', width: '140%', height: '60%', opacity: 0.9 },
  logo: { fontFamily: Fonts.black, fontSize: 44, color: Colors.stubWhite },
  tagline: { fontFamily: Fonts.bold, fontSize: 13, letterSpacing: 3, color: Colors.inkNavy },
});
