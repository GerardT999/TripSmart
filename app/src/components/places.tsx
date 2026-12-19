import Feather from '@expo/vector-icons/Feather';
import { Image as RemoteImage } from 'expo-image';
import { Link, type Href } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Fonts, Radius, Spacing } from '@/constants/theme';
import type { ForecastDay } from '@/data/types';
import { weekday } from '@/lib/dates';
import { isRainy, toFahrenheit, weatherIcon } from '@/lib/weather';

const DOTTED_MAP = require('@/assets/images/dotted-map.png');

/** Photo slot: the Wikipedia photo when there is one, otherwise a blue dotted panel. */
export function PhotoPlaceholder({ height = 120, label, imageUrl }: { height?: number; label: string; imageUrl?: string }) {
  if (imageUrl) {
    return (
      <RemoteImage
        source={{ uri: imageUrl }}
        style={{ height, width: '100%', backgroundColor: Colors.passBlue }}
        contentFit="cover"
        transition={200}
        accessibilityLabel={`Photo of ${label}`}
      />
    );
  }
  return (
    <View style={[s.photo, { height }]} accessibilityElementsHidden>
      <Image source={DOTTED_MAP} style={s.photoMap} resizeMode="cover" />
      <Text style={s.photoLabel}>{label}</Text>
    </View>
  );
}

export function PlaceCard({ title, subtitle, href, favorite, onToggleFavorite, imageUrl }: { title: string; subtitle: string; href: Href; favorite?: boolean; onToggleFavorite?: () => void; imageUrl?: string }) {
  return (
    <View style={s.card}>
      <Link href={href} asChild>
        <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${subtitle}`}>
          <PhotoPlaceholder height={96} label={title} imageUrl={imageUrl} />
          <View style={s.cardBody}>
            <Text style={s.cardTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={s.cardSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </Pressable>
      </Link>
      {onToggleFavorite && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? `Remove ${title} from favorites` : `Save ${title} to favorites`}
          onPress={onToggleFavorite}
          style={s.heart}
          hitSlop={4}>
          <Feather name="heart" size={18} color={favorite ? Colors.alertCoral : Colors.inkNavy} />
        </Pressable>
      )}
    </View>
  );
}

/** A row of forecast days; rainy days are highlighted in coral. */
export function ForecastStrip({ days, fahrenheit }: { days: ForecastDay[]; fahrenheit?: boolean }) {
  const t = (c: number) => `${fahrenheit ? toFahrenheit(c) : c}°`;
  return (
    <View style={s.strip}>
      {days.map((d) => {
        const rainy = isRainy(d);
        return (
          <View
            key={d.date}
            style={[s.day, rainy && { backgroundColor: Colors.coralTint }]}
            accessible
            accessibilityLabel={`${weekday(d.date)}: high ${t(d.high)}, low ${t(d.low)}, ${d.precipProb}% chance of rain`}>
            <Text style={[s.dayName, rainy && { color: Colors.coralText }]}>{weekday(d.date)}</Text>
            <Feather name={weatherIcon(d.code)} size={20} color={rainy ? Colors.alertCoral : Colors.passBlue} />
            <Text style={[s.high, rainy && { color: Colors.coralText }]}>{t(d.high)}</Text>
            <Text style={s.low}>{t(d.low)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  photo: { backgroundColor: Colors.passBlue, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoMap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: undefined, height: undefined },
  photoLabel: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.stubWhite, paddingHorizontal: Spacing.sm, textAlign: 'center' },
  card: { flex: 1, backgroundColor: Colors.stubWhite, borderRadius: Radius.md, overflow: 'hidden' },
  cardBody: { padding: Spacing.md },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  cardSubtitle: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate, marginTop: 2 },
  heart: { position: 'absolute', top: 8, right: 8, width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.stubWhite, alignItems: 'center', justifyContent: 'center' },
  strip: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: Spacing.sm, borderRadius: 10 },
  dayName: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.slate },
  high: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.inkNavy },
  low: { fontFamily: Fonts.regular, fontSize: 12, color: Colors.slate },
});
