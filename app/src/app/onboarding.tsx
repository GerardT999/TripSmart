import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, type IconName } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useAppStore } from '@/state/AppStore';

const DOTTED_MAP = require('@/assets/images/dotted-map.png');

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'compass', title: 'Discover places', body: 'Search real destinations and see weather, holidays and top attractions in one place.' },
  { icon: 'calendar', title: 'Plan day by day', body: 'Generate an itinerary from your interests. Rainy day? Swap outdoor plans for indoor ones in one tap.' },
  { icon: 'credit-card', title: 'Track spending', body: 'Log expenses in dollars or euros, see your pace and get a heads-up at 80% of your budget.' },
  { icon: 'bell', title: 'Stay in the loop', body: 'Trip reminders, rain alerts and invitations arrive as push notifications.' },
];

/** Screen 2: Onboarding. Explains the main features, then goes to Login. */
export default function OnboardingScreen() {
  const { dispatch } = useAppStore();
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  function finish() {
    dispatch({ type: 'finishOnboarding' });
    router.replace('/login');
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.top}>
        <Pressable accessibilityRole="button" onPress={finish} style={s.skip} hitSlop={8}>
          <Text style={s.skipText}>Skip</Text>
        </Pressable>
      </View>
      <View style={s.hero}>
        <Image source={DOTTED_MAP} style={s.map} resizeMode="contain" accessibilityElementsHidden />
        <View style={s.iconWrap}>
          <Feather name={step.icon} size={44} color={Colors.passBlue} />
        </View>
      </View>
      <View style={s.textBlock}>
        <Text style={s.title} accessibilityRole="header">
          {step.title}
        </Text>
        <Text style={s.body}>{step.body}</Text>
      </View>
      <View style={s.dots} accessibilityLabel={`Step ${index + 1} of ${STEPS.length}`}>
        {STEPS.map((_, i) => (
          <View key={i} style={[s.dot, i === index && s.dotActive]} />
        ))}
      </View>
      <View style={s.footer}>
        <Button label={last ? 'Get started' : 'Next'} onPress={() => (last ? finish() : setIndex(index + 1))} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.passBlue },
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: Spacing.lg },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: Spacing.sm },
  skipText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.stubWhite },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  map: { position: 'absolute', width: '130%', height: '80%' },
  iconWrap: { width: 112, height: 112, borderRadius: 32, backgroundColor: Colors.stubWhite, alignItems: 'center', justifyContent: 'center' },
  textBlock: { paddingHorizontal: Spacing.xl, gap: Spacing.sm, minHeight: 150 },
  title: { fontFamily: Fonts.black, fontSize: 30, color: Colors.stubWhite },
  body: { fontFamily: Fonts.medium, fontSize: 16, lineHeight: 24, color: Colors.stubWhite },
  dots: { flexDirection: 'row', gap: 8, paddingHorizontal: Spacing.xl, marginBottom: Spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.mapDots },
  dotActive: { width: 24, backgroundColor: Colors.stubWhite },
  footer: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
});

