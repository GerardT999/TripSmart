import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState, QueryView } from '@/components/states';
import { Card, Chip, ListRow, Screen, SourceNote, Tag } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ATTRACTIONS } from '@/data/mock';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { timeAgo } from '@/lib/dates';
import { recommendAttractions } from '@/lib/recommend';
import { useAppStore } from '@/state/AppStore';

type Filter = 'all' | 'indoor' | 'outdoor';

/**
 * Screen 10: Attractions. OpenStreetMap places ranked by interests (recommendAttractions on the
 * server, via Overpass). Re-ranked here too, so a new favorite or interest shows at once.
 */
export default function AttractionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useAppStore();
  const [filter, setFilter] = useState<Filter>('all');
  const dest = state.catalog.destinations[id];
  const query = useRemote<Remote.Ranked[]>(`attractions|${id}`, (o) => Remote.recommendAttractions(id, o), () =>
    ATTRACTIONS.filter((a) => a.destinationId === id).map((a) => ({ ...a, match: 0 })),
  );

  return (
    <Screen title={dest ? `${dest.name} attractions` : 'Attractions'}>
      <View style={s.chips}>
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Indoor" selected={filter === 'indoor'} onPress={() => setFilter('indoor')} />
        <Chip label="Outdoor" selected={filter === 'outdoor'} onPress={() => setFilter('outdoor')} />
      </View>
      <QueryView query={query}>
        {(loaded, fetchedAt) => {
          const all = recommendAttractions(state.preferences.interests, state.favorites, id, loaded);
          if (all.length === 0)
            return <EmptyState icon="map" title="No places found" message="OpenStreetMap has no museums, sights or parks listed near this city yet." />;
          const list = all.filter((a) => filter === 'all' || (filter === 'indoor' ? a.indoor : !a.indoor));
          if (list.length === 0)
            return <EmptyState icon="map" title="Nothing here yet" message="No places match this filter. Try another one." />;
          return (
            <>
              <Card style={{ padding: 0 }}>
                {list.map((a, i) => (
                  <ListRow
                    key={a.id}
                    icon={a.indoor ? 'home' : 'sun'}
                    tone={a.indoor ? 'teal' : 'amber'}
                    title={a.name}
                    subtitle={`${a.category} · ${a.indoor ? 'Indoor' : 'Outdoor'} · about ${Math.round(a.durationMin / 15) * 15} min`}
                    right={<Tag label={`${a.match}%`} tone="blue" />}
                    href={`/attraction/${a.id}`}
                    last={i === list.length - 1}
                  />
                ))}
              </Card>
              <SourceNote text={`Places © OpenStreetMap contributors · updated ${timeAgo(fetchedAt.toISOString())}`} />
            </>
          );
        }}
      </QueryView>
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', gap: Spacing.sm },
});
