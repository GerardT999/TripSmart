import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { EmptyState, QueryView } from '@/components/states';
import { Body, Card, Chip, ListRow, Screen, SourceNote } from '@/components/ui';
import { Colors, Fonts, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { DESTINATIONS } from '@/data/mock';
import * as Remote from '@/data/remote';
import type { Destination } from '@/data/types';
import { useRemote } from '@/hooks/useRemote';

const REGIONS = ['All', 'Europe', 'Americas', 'Asia'] as const;
type Region = (typeof REGIONS)[number];
const EUROPE = 'PT ES FR IT DE NL BE GB IE CH AT CZ PL GR HR HU DK SE NO FI IS SK SI RO BG MT LU EE LV LT TR';
const AMERICAS = 'US CA MX BR AR CL CO PE CU DO PR CR PA GT UY EC BO VE JM BS';
const ASIA = 'JP CN KR TW HK TH VN SG MY ID PH IN NP LK AE QA IL JO KH LA MO';
function regionOf(cc: string): Region | null {
  if (EUROPE.includes(cc)) return 'Europe';
  if (AMERICAS.includes(cc)) return 'Americas';
  if (ASIA.includes(cc)) return 'Asia';
  return null;
}

/** Screen 8: Destination search. Live city search (searchDestinations: Open-Meteo Geocoding, cached). */
export default function SearchScreen() {
  const [text, setText] = useState('');
  const [q, setQ] = useState(''); // waits until typing pauses, so each keystroke isn't a request
  const [region, setRegion] = useState<Region>('All');

  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);

  const query = useRemote<Destination[]>(
    q.length >= 2 ? `search|${q.toLowerCase()}` : null,
    (o) => Remote.searchDestinations(q, o),
    () => DESTINATIONS.filter((d) => d.name.toLowerCase().includes(q.toLowerCase()) || d.country.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <Screen title="Search">
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Lisbon, Kyoto, Chicago…"
        placeholderTextColor={Colors.slate}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Search destinations"
        style={s.input}
      />
      <View style={s.chips}>
        {REGIONS.map((r) => (
          <Chip key={r} label={r} selected={region === r} onPress={() => setRegion(r)} />
        ))}
      </View>
      {q.length < 2 ? (
        <Body>Type at least 2 letters of a city name.</Body>
      ) : (
        <QueryView query={query}>
          {(found) => {
            const results = found.filter((d) => region === 'All' || regionOf(d.countryCode) === region);
            return results.length === 0 ? (
              <EmptyState
                icon="search"
                title="No matches"
                message={found.length ? `No ${region} results for “${q}”. Try All.` : `Nothing found for “${q}”. Check the spelling or try a bigger city nearby.`}
              />
            ) : (
              <>
                <Card style={{ padding: 0 }}>
                  {results.map((d, i) => (
                    <ListRow
                      key={d.id}
                      icon="map-pin"
                      title={d.name}
                      subtitle={[d.region, d.country].filter(Boolean).join(', ')}
                      href={`/explore/${d.id}`}
                      last={i === results.length - 1}
                    />
                  ))}
                </Card>
                <SourceNote text="Search by Open-Meteo.com" />
              </>
            );
          }}
        </QueryView>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  input: { minHeight: TouchTarget + 4, borderRadius: Radius.md, backgroundColor: Colors.stubWhite, paddingHorizontal: Spacing.md, fontFamily: Fonts.medium, fontSize: 16, color: Colors.inkNavy },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
