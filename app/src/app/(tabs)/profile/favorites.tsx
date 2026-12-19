import { EmptyState } from '@/components/states';
import { Card, IconButton, ListRow, Screen, SectionHeader } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { useAppStore } from '@/state/AppStore';

/** Screen 12: Favorites. Saved destinations and attractions (Favorite). */
export default function FavoritesScreen() {
  const { state, dispatch } = useAppStore();
  const destinations = state.favorites.map((id) => state.catalog.destinations[id]).filter(Boolean);
  const attractions = state.favorites.map((id) => state.catalog.attractions[id]).filter(Boolean);
  const remove = (id: string) => dispatch({ type: 'toggleFavorite', id });

  return (
    <Screen title="Favorites">
      {destinations.length === 0 && attractions.length === 0 ? (
        <Card>
          <EmptyState
            icon="heart"
            title="Save places you love"
            message="Tap the heart on any destination or attraction to keep it here."
            actionLabel="Explore destinations"
            href="/explore"
          />
        </Card>
      ) : (
        <>
          {destinations.length > 0 && (
            <>
              <SectionHeader label="Destinations" />
              <Card style={{ padding: 0 }}>
                {destinations.map((d, i) => (
                  <ListRow
                    key={d.id}
                    icon="map-pin"
                    title={d.name}
                    subtitle={d.country}
                    href={`/explore/${d.id}`}
                    right={<IconButton icon="heart" label={`Remove ${d.name} from favorites`} tint={Colors.alertCoral} onPress={() => remove(d.id)} />}
                    last={i === destinations.length - 1}
                  />
                ))}
              </Card>
            </>
          )}
          {attractions.length > 0 && (
            <>
              <SectionHeader label="Attractions" />
              <Card style={{ padding: 0 }}>
                {attractions.map((a, i) => (
                  <ListRow
                    key={a.id}
                    icon={a.indoor ? 'home' : 'sun'}
                    tone={a.indoor ? 'teal' : 'amber'}
                    title={a.name}
                    subtitle={`${a.category} · ${state.catalog.destinations[a.destinationId]?.name ?? ''}`}
                    href={`/attraction/${a.id}`}
                    right={<IconButton icon="heart" label={`Remove ${a.name} from favorites`} tint={Colors.alertCoral} onPress={() => remove(a.id)} />}
                    last={i === attractions.length - 1}
                  />
                ))}
              </Card>
            </>
          )}
        </>
      )}
    </Screen>
  );
}
