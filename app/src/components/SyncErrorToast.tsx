import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Banner, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppStore } from '@/state/AppStore';

/** Shows when a change couldn't be saved to Back4App (live mode). */
export function SyncErrorToast() {
  const { state, dispatch } = useAppStore();
  const insets = useSafeAreaInsets();
  if (!state.syncError) return null;
  return (
    <View style={[s.wrap, { bottom: insets.bottom + 72 }]} accessibilityLiveRegion="polite">
      <Banner tone="coral" icon="cloud-off" title="Not saved" message={state.syncError}>
        <Button label="OK" variant="secondary" onPress={() => dispatch({ type: 'setSyncError', message: null })} />
      </Banner>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: Spacing.lg, right: Spacing.lg },
});
