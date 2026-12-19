/**
 * Sample responses for the integration test, shaped like the real APIs (checked against
 * the providers' docs and live responses). Special inputs trigger errors:
 *   city search "Failtown" -> HTTP 500, "Busytown" -> HTTP 429
 *   Nager.Date v4 always fails -> tests the v3 fallback URL
 */
const calls = [];
const pushes = []; // messages sent to Expo Push

function forecast(lat) {
  const start = new Date();
  const time = [];
  for (let i = 0; i < 16; i++) time.push(new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10));
  return {
    latitude: lat,
    daily: {
      time,
      weather_code: time.map((_, i) => (i === 4 ? 63 : i === 6 ? 2 : 1)),
      temperature_2m_max: time.map((_, i) => 20 + (i % 4)),
      temperature_2m_min: time.map((_, i) => 12 + (i % 3)),
      precipitation_probability_max: time.map((_, i) => (i === 4 ? 85 : i === 5 ? 65 : i === 1 ? 90 : 10)), // tomorrow rainy for the weather job
    },
  };
}

const WIKI = {
  Lisbon: { title: 'Lisbon', extract: 'Lisbon is the capital and largest city of Portugal.', lat: 38.7253, lon: -9.15 },
  Porto: { title: 'Porto', extract: 'Porto is the second largest city in Portugal.', lat: 41.1621, lon: -8.6219 },
  Paris: { title: 'Paris', extract: 'Paris is the capital of France.', lat: 48.8567, lon: 2.3522 },
  'Paris, Texas': { title: 'Paris, Texas', extract: 'Paris is a city in Lamar County, Texas.', lat: 33.6609, lon: -95.5555 },
  'Clérigos Tower': { title: 'Clérigos Church', extract: 'The Clérigos Church is a Baroque church in Porto, known for its tower.', lat: 41.1457, lon: -8.6146 },
};

function wiki(url) {
  const title = decodeURIComponent(url.match(/titles=([^&]+)/)[1]);
  const w = WIKI[title];
  if (!w) return { batchcomplete: true, query: { pages: [{ ns: 0, title, missing: true }] } };
  return {
    batchcomplete: true,
    query: {
      pages: [
        {
          pageid: 1,
          title: w.title,
          extract: w.extract,
          thumbnail: { source: `https://upload.wikimedia.org/${encodeURIComponent(w.title)}.jpg`, width: 800, height: 600 },
          fullurl: `https://en.wikipedia.org/wiki/${encodeURIComponent(w.title.replace(/ /g, '_'))}`,
          coordinates: [{ lat: w.lat, lon: w.lon, primary: true, globe: 'earth' }],
        },
      ],
    },
  };
}

function geocoding(url) {
  const name = decodeURIComponent(url.match(/name=([^&]+)/)[1]).toLowerCase();
  if (name === 'failtown') return { status: 500, data: { error: true } };
  if (name === 'busytown') return { status: 429, data: { error: true } };
  const results = {
    lisbon: [
      { id: 2267057, name: 'Lisbon', latitude: 38.72509, longitude: -9.1498, feature_code: 'PPLC', country_code: 'PT', country: 'Portugal', admin1: 'Lisbon', population: 517802 },
      { id: 5161262, name: 'Lisbon', latitude: 40.772, longitude: -80.76813, feature_code: 'PPL', country_code: 'US', country: 'United States', admin1: 'Ohio', population: 2727 },
    ],
    porto: [
      { id: 2735943, name: 'Porto', latitude: 41.14961, longitude: -8.61099, feature_code: 'PPLA', country_code: 'PT', country: 'Portugal', admin1: 'Porto', population: 249633 },
      { id: 9999, name: 'Porto District', latitude: 41.2, longitude: -8.4, feature_code: 'ADM1', country_code: 'PT', country: 'Portugal', population: 1800000 },
    ],
    paris: [
      { id: 2988507, name: 'Paris', latitude: 48.85341, longitude: 2.3488, feature_code: 'PPLC', country_code: 'FR', country: 'France', admin1: 'Île-de-France', population: 2138551 },
      { id: 4717560, name: 'Paris', latitude: 33.66094, longitude: -95.55551, feature_code: 'PPLA2', country_code: 'US', country: 'United States', admin1: 'Texas', population: 24782 },
    ],
  }[name];
  return { status: 200, data: results ? { results, generationtime_ms: 1.2 } : { generationtime_ms: 0.4 } };
}

function overpass() {
  return {
    version: 0.6,
    elements: [
      { type: 'node', id: 101, lat: 41.1457, lon: -8.6146, tags: { name: 'Clérigos Tower', tourism: 'attraction', wikipedia: 'en:Clérigos Tower' } },
      { type: 'way', id: 202, center: { lat: 41.1478, lon: -8.6108 }, tags: { name: 'Museu Nacional Soares dos Reis', tourism: 'museum' } },
      { type: 'node', id: 303, lat: 41.14, lon: -8.61, tags: { name: 'Miradouro da Vitória', tourism: 'viewpoint' } },
      { type: 'relation', id: 404, center: { lat: 41.15, lon: -8.62 }, tags: { name: 'Jardins do Palácio de Cristal', leisure: 'park', wikipedia: 'pt:Jardins' } },
      { type: 'node', id: 505, lat: 41.149, lon: -8.6, tags: { name: 'Mercado do Bolhão', amenity: 'marketplace' } },
      { type: 'node', id: 606, lat: 41.14, lon: -8.61, tags: { tourism: 'attraction' } }, // no name: skipped
      { type: 'node', id: 707, lat: 41.1457, lon: -8.6146, tags: { name: 'clérigos tower', tourism: 'attraction' } }, // duplicate
      { type: 'node', id: 808, lat: 38.6916, lon: -9.216, tags: { name: 'Belém Tower', historic: 'castle' } }, // same name as a sample place (Lisbon)
    ],
  };
}

async function respond(url, body) {
  calls.push(url);
  if (url.includes('geocoding-api.open-meteo.com')) return geocoding(url);
  if (url.includes('api.open-meteo.com/v1/forecast')) return { status: 200, data: forecast(Number(url.match(/latitude=([-\d.]+)/)[1])) };
  if (url.includes('wikipedia.org/w/api.php')) return { status: 200, data: wiki(url) };
  if (url.includes('api.frankfurter.dev')) {
    const from = url.match(/from=(\w+)/)[1];
    const to = url.match(/to=(\w+)/)[1];
    const date = url.match(/v1\/([^?]+)/)[1];
    const rate = from === 'USD' ? 0.93362 : 1.07109;
    return { status: 200, data: { amount: 1, base: from, date: date === 'latest' ? '2026-12-17' : date, rates: { [to]: rate } } };
  }
  if (url.includes('nagerholidays.com')) return { status: 503, data: {} };
  if (url.includes('date.nager.at')) {
    const year = url.match(/PublicHolidays\/(\d+)/)[1];
    return {
      status: 200,
      data: [
        { date: `${year}-04-25`, localName: 'Dia da Liberdade', name: 'Freedom Day', countryCode: 'PT', global: true, types: ['Public'] },
        { date: `${year}-06-10`, localName: 'Dia de Portugal', name: 'Portugal Day', countryCode: 'PT', global: true, types: ['Public'] },
      ],
    };
  }
  if (url.includes('overpass-api.de')) return { status: 200, data: overpass(body) };
  if (url.includes('exp.host/--/api/v2/push/send')) {
    const messages = JSON.parse(body);
    pushes.push(...messages);
    return {
      status: 200,
      data: {
        data: messages.map((m, i) =>
          m.to.includes('Gone') ? { status: 'error', message: 'not registered', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: `ticket-${pushes.length}-${i}` },
        ),
      },
    };
  }
  if (url.includes('exp.host/--/api/v2/push/getReceipts')) {
    const { ids } = JSON.parse(body);
    return { status: 200, data: { data: Object.fromEntries(ids.map((id) => [id, { status: 'ok' }])) } };
  }
  return { status: 404, data: {} };
}

module.exports = { respond, calls, pushes };
