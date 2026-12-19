import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';
import { useAppStore } from '@/state/AppStore';

type FeatherName = ComponentProps<typeof Feather>['name'];

type TabIconProps = { name: FeatherName; color: ColorValue; size: number };

function TabIcon({ name, color, size }: TabIconProps) {
  // The tab bar passes our hex tint colors as strings; Feather doesn't take numeric colors.
  return <Feather name={name} color={typeof color === 'string' ? color : Colors.slate} size={size} />;
}

/** The 5 bottom tabs from docs/screen-map.md. */
export default function TabsLayout() {
  const { state } = useAppStore();
  const unread = state.notifications.filter((n) => !n.readAt).length;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.passBlue,
        tabBarInactiveTintColor: Colors.slate,
        tabBarLabelStyle: { fontFamily: Fonts.bold, fontSize: 11 },
        tabBarStyle: { backgroundColor: Colors.stubWhite, borderTopColor: Colors.border },
      }}>
      <Tabs.Screen
        name="home"
        options={{ title: 'Home', tabBarIcon: (p) => <TabIcon name="home" {...p} /> }}
      />
      <Tabs.Screen
        name="explore"
        options={{ title: 'Explore', tabBarIcon: (p) => <TabIcon name="compass" {...p} /> }}
      />
      <Tabs.Screen
        name="trips"
        options={{ title: 'Trips', tabBarIcon: (p) => <TabIcon name="map" {...p} /> }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarIcon: (p) => <TabIcon name="bell" {...p} />,
          tabBarBadge: unread > 0 ? unread : undefined,
          tabBarBadgeStyle: { backgroundColor: Colors.alertCoral, fontFamily: Fonts.bold },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: (p) => <TabIcon name="user" {...p} /> }}
      />
    </Tabs>
  );
}
