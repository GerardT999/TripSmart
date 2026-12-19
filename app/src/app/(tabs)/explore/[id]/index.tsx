import { useLocalSearchParams } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { ForecastStrip, PhotoPlaceholder } from '@/components/places';
import { EmptyState, QueryView } from '@/components/states';
import { Banner, Body, Button, Card, IconButton, ListRow, Screen, SectionHeader, SourceNote, Tag } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import * as Remote from '@/data/remote';
import { useRemote } from '@/hooks/useRemote';
import { formatLongDate, timeAgo, todayISO } from '@/lib/dates';
import { nextHoliday } from '@/lib/holidays';
import { recommendAttractions } from '@/lib/recommend';
import { useAppStore } from '@/state/AppStore';
import { attractionsIn } from '@/state/catalog';

/** Screen 9: Destination details (getDestination: MediaWiki + Open-Meteo + Nager.Date). */
export default function DestinationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch } = useAppStore();
  const catalog = state.catalog;
  const query = useRemote<Remote.DestinationDetails | null>(
    `destination|${id}`,
    (o) => Remote.destinationDetails(id, o),
    () => {
      const d = catalog.destinations[id];
      return d ? { destination: d, forecast: catalog.forecasts[id] ?? null, holidays: catalog.holidays[d.countryCode] ?? null } : null;
    },
  );
  const fav = state.favorites.includes(id);

  return (
    <Screen
      title="Destination"
      right={
        <IconButton
          icon="heart"
          label={fav ? 'Remove from favorites' : 'Save to favorites'}
          tint={fav ? Colors.alertCoral : Colors.inkNavy}
          onPress={() => dispatch({ type: 'toggleFavorite', id })}
        />
      }>
      <QueryView query={query}>
        {(details) => {
          if (!details) return <EmptyState icon="map-pin" title="Destination not found" message="It may have been removed. Try searching again." actionLabel="Search" href="/explore/search" />;
          const d = details.destination;
          const today = todayISO();
          const forecast = (details.forecast?.days ?? []).filter((f) => f.date >= today).slice(0, 5);
          const holiday = details.holidays ? nextHoliday(details.holidays, today) : null;
          const top = recommendAttractions(state.preferences.interests, state.favorites, d.id, attractionsIn(catalog, d.id)).slice(0, 3);
          return (
            <>
              <View style={s.hero}>
                <PhotoPlaceholder height={150} label={d.name} imageUrl={d.imageUrl} />
              </View>
              <View>
                <Text style={s.name} accessibilityRole="header">
                  {d.name}
                </Text>
                <Text style={s.country}>
                  {d.country} · {d.code}
                </Text>
              </View>
              <Body>{d.summary}</Body>
              <SourceNote text={`From Wikipedia · updated ${timeAgo(d.fetchedAt)}`} />
              {!!d.wikiUrl && (
                <Button label="Read more on Wikipedia" icon="external-link" variant="secondary" onPress={() => Linking.openURL(d.wikiUrl!)} />
              )}

              <Card>
                <View style={s.row}>
                  <Text style={s.cardTitle}>Forecast</Text>
                  {details.forecast && <Text style={s.note}>Open-Meteo.com · updated {timeAgo(details.forecast.fetchedAt)}</Text>}
                </View>
                {forecast.length ? (
                  <ForecastStrip days={forecast} fahrenheit={state.preferences.homeCurrency === 'USD'} />
                ) : (
                  <Body muted>The forecast is unavailable right now. Pull back in a minute to try again.</Body>
                )}
              </Card>

              {holiday && (
                <Banner
                  tone="blue"
                  icon="calendar"
                  title={`Next public holiday: ${holiday.name}`}
                  message={`${formatLongDate(holiday.date)} · Holidays from Nager.Date`}
                />
              )}

              <SectionHeader label="Top attractions" actionLabel="See all" href={`/explore/${d.id}/attractions`} />
              <Card style={{ padding: 0 }}>
                {top.length === 0 ? (
                  <ListRow icon="map" title="Find attractions" subtitle="Museums, sights and parks from OpenStreetMap" href={`/explore/${d.id}/attractions`} last />
                ) : (
                  top.map((a, i) => (
                    <ListRow
                      key={a.id}
                      title={a.name}
                      subtitle={`${a.category} · ${a.indoor ? 'indoor' : 'outdoor'}`}
                      right={<Tag label={`${a.match}%`} tone="teal" />}
                      href={`/attraction/${a.id}`}
                      last={i === top.length - 1}
                    />
                  ))
                )}
              </Card>
              <SourceNote text="Places © OpenStreetMap contributors" />

              <Button label="Plan a trip here" icon="plus" href={`/trips/new?destination=${d.id}`} />
            </>
          );
        }}
      </QueryView>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: Radius.lg, overflow: 'hidden' },
  name: { fontFamily: Fonts.black, fontSize: 30, color: Colors.inkNavy },
  country: { fontFamily: Fonts.medium, fontSize: 14, color: Colors.slate },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.inkNavy },
  note: { fontFamily: Fonts.regular, fontSize: 11, color: Colors.slate },
});
