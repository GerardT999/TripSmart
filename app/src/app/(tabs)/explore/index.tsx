import Feather from '@expo/vector-icons/Feather';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlaceCard } from '@/components/places';
import { QueryView } from '@/components/states';
import { Screen, SectionHeader, SourceNote } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { DESTINATIONS } from '@/data/mock';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { timeAgo } from '@/lib/dates';
import { recommendAttractions } from '@/lib/recommend';
import { useAppStore } from '@/state/AppStore';

/** Screen 7: Explore. Discover destinations (getFeaturedDestinations: Destination + MediaWiki). */
export default function ExploreScreen() {
  const { state, dispatch } = useAppStore();
  const query = useRemote('featured', Remote.featuredDestinations, () => DESTINATIONS);
  // Picks from places already loaded (trip destinations, visited cities).
  const picks = recommendAttractions(state.preferences.interests, state.favorites, undefined, Object.values(state.catalog.attractions)).slice(0, 4);

  return (
    <Screen title="Explore" largeTitle>
      <Link href="/explore/search" asChild>
        <Pressable accessibilityRole="search" accessibilityLabel="Search destinations" style={s.search}>
          <Feather name="search" size={20} color={Colors.slate} />
          <Text style={s.searchText}>Search a city or country</Text>
        </Pressable>
      </Link>

      <QueryView query={query}>
        {(destinations, fetchedAt) => (
          <>
            <SectionHeader label="Popular destinations" />
            <View style={s.grid}>
              {destinations.map((d) => (
                <View key={d.id} style={s.item}>
                  <PlaceCard
                    title={d.name}
                    subtitle={d.country}
                    imageUrl={d.imageUrl}
                    href={`/explore/${d.id}`}
                    favorite={state.favorites.includes(d.id)}
                    onToggleFavorite={() => dispatch({ type: 'toggleFavorite', id: d.id })}
                  />
                </View>
              ))}
            </View>
            <SourceNote text={`Text from Wikipedia · updated ${timeAgo(fetchedAt.toISOString())}`} />

            {picks.length > 0 && <SectionHeader label="Picked for your interests" />}
            <View style={s.grid}>
              {picks.map((a) => (
                <View key={a.id} style={s.item}>
                  <PlaceCard
                    title={a.name}
                    subtitle={`${a.category} · ${state.catalog.destinations[a.destinationId]?.name ?? ''}`}
                    imageUrl={a.imageUrl}
                    href={`/attraction/${a.id}`}
                    favorite={state.favorites.includes(a.id)}
                    onToggleFavorite={() => dispatch({ type: 'toggleFavorite', id: a.id })}
                  />
                </View>
              ))}
            </View>
          </>
        )}
      </QueryView>
    </Screen>
  );
}

const s = StyleSheet.create({
  search: { minHeight: TouchTarget + 4, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.stubWhite, borderRadius: Radius.md, paddingHorizontal: Spacing.md },
  searchText: { fontFamily: Fonts.medium, fontSize: 15, color: Colors.slate },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  item: { width: '47%', flexGrow: 1 },
});
