const Parse = require('parse/node');
Parse.initialize('test-app', 'test-js', 'test-master'); // local test server only
Parse.serverURL = 'http://localhost:1337/parse';
let pass = 0, failN = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ', m); } else { failN++; console.log('  FAIL', m); } };
const rejects = async (p, m) => { try { await p; ok(false, m + ' (should fail)'); } catch (e) { ok(true, `${m} -> ${e.message}`); } };
const run = (name, params, user) => Parse.Cloud.run(name, params, user ? { sessionToken: user.getSessionToken() } : {});
const today = new Date(); const iso = (d) => d.toISOString().slice(0, 10);
const plus = (n) => iso(new Date(Date.now() + n * 86400000));

(async () => {
  await rejects(Parse.Cloud.run('setupDatabase'), 'setupDatabase refuses without master key');
  const setup = await Parse.Cloud.run('setupDatabase', {}, { useMasterKey: true });
  ok(setup.ok && setup.classes.length === 16, `setup created ${setup.classes.length} classes, admin role ${setup.adminRole}, places ${JSON.stringify(setup.places)}`);
  console.log('  index notes:', setup.classes.flatMap(c => c.indexesAdded.filter(i => i.includes('skipped')).map(i => c.class + '.' + i)).slice(0,3));
  const again = await Parse.Cloud.run('setupDatabase', {}, { useMasterKey: true });
  ok(again.classes.every(c => !c.created && c.fieldsAdded.length === 0), 'setup is safe to run twice');

  const mk = async (email, name) => { const u = new Parse.User(); u.set({ username: email, email, password: 'password123', displayName: name }); await u.signUp(); return u; };
  const a = await mk('alex@example.com', 'Alex');
  const b = await mk('bea@example.com', 'Bea');
  await Parse.User.logOut().catch(()=>{});

  const d0 = await run('getMyData', {}, a);
  ok(d0.trips.length === 0 && d0.preferences.homeCurrency === 'USD' && d0.user.name === 'Alex', 'new user loads empty data with default preferences');
  await rejects(run('getMyData', {}), 'getMyData refuses signed-out callers');

  const trip = { id: 'tripA1', title: 'Lisbon spring', destinationId: 'lisbon', originCode: 'JFK', originName: 'New York', startDate: plus(3), endDate: plus(7), budgetMinor: 120000, currency: 'USD', interests: ['history', 'food'] };
  await rejects(run('saveTrip', { trip: { ...trip, endDate: plus(30) } }, a), 'rejects a 28-day trip');
  await rejects(run('saveTrip', { trip: { ...trip, currency: 'GBP' } }, a), 'rejects GBP');
  const t = await run('saveTrip', { trip }, a);
  ok(t.id === 'tripA1' && t.destinationId === 'lisbon' && t.ownerId === a.id, 'trip saved with the app id');
  await run('saveTrip', { trip: { ...trip, title: 'Lisbon in spring' } }, a);

  await run('syncPacking', { tripId: 'tripA1', items: [ { id: 'p1', label: 'Umbrella', reason: 'Rain Tue', source: 'suggested', completed: false }, { id: 'p2', label: 'Sunscreen', reason: 'Sunny', source: 'suggested', completed: false } ] }, a);
  await run('savePackingItem', { item: { id: 'p3', tripId: 'tripA1', label: 'Phrasebook' } }, a);
  await run('setPackingCompleted', { itemId: 'p2', completed: true }, a);
  const sync2 = await run('syncPacking', { tripId: 'tripA1', items: [ { id: 'p4', label: 'Adapter', reason: 'EU plugs', source: 'suggested', completed: false } ] }, a);
  ok(sync2.removed === 1 && sync2.added === 1, 'regenerate removed unticked Umbrella, kept ticked Sunscreen and manual Phrasebook');

  const e = await run('saveExpense', { expense: { id: 'e1', tripId: 'tripA1', amountMinor: 1000, currency: 'EUR', category: 'food', note: 'Pastéis', spentAt: plus(3), rate: 1.08, rateDate: plus(3) } }, a);
  ok(e.convertedMinor === 1071 && e.rate === 1.07109 && e.creatorName === 'Alex', 'EUR expense converted to USD cents at the Frankfurter rate (1071)');
  const eAgain = await run('saveExpense', { expense: { id: 'e1', tripId: 'tripA1', amountMinor: 1000, currency: 'EUR', category: 'food', note: 'Pastéis', spentAt: plus(3), rate: 1.08 } }, a);
  ok(eAgain.id === 'e1', 'retrying the same expense does not duplicate it');
  await rejects(run('saveExpense', { expense: { id: 'e2', tripId: 'tripA1', amountMinor: -5, currency: 'USD', category: 'food', spentAt: plus(3), rate: 1 } }, a), 'rejects a negative amount');

  const it = await run('saveItinerary', { tripId: 'tripA1', activities: [ { id: 'a1', dayIndex: 1, attractionId: 'belem-tower', startTime: '09:00', durationMin: 90, order: 0, source: 'generated' }, { id: 'a2', dayIndex: 2, attractionId: 'gulbenkian', startTime: '10:00', durationMin: 120, order: 0, source: 'manual' } ] }, a);
  ok(it.saved === 2, 'itinerary saved');

  // Direct client writes and reads
  const T = Parse.Object.extend('Trip');
  await rejects(new T({ title: 'hack' }).save(null, { sessionToken: b.getSessionToken() }), 'client cannot create a Trip directly');
  const bSeesTrip = await new Parse.Query('Trip').find({ sessionToken: b.getSessionToken() });
  ok(bSeesTrip.length === 0, 'Bea cannot read Alex’s trip before joining');
  const aSeesTrip = await new Parse.Query('Trip').find({ sessionToken: a.getSessionToken() });
  ok(aSeesTrip.length === 1, 'Alex can read his trip through its ACL');
  await rejects(new Parse.Query(Parse.User).find({ sessionToken: b.getSessionToken() }), 'users cannot list other users');
  await rejects(run('saveExpense', { expense: { id: 'e9', tripId: 'tripA1', amountMinor: 100, currency: 'USD', category: 'food', spentAt: plus(3), rate: 1 } }, b), 'non-member cannot add an expense');

  // Invite
  const m = await run('inviteMember', { member: { id: 'm1', tripId: 'tripA1', email: 'Bea@Example.com' } }, a);
  ok(m.status === 'invited' && m.email === 'bea@example.com', 'invite saved with lowercased email');
  await run('inviteMember', { member: { id: 'm1b', tripId: 'tripA1', email: 'bea@example.com' } }, a);
  await rejects(run('inviteMember', { member: { id: 'm2', tripId: 'tripA1', email: 'x@example.com' } }, b), 'only the owner can invite');
  const bd = await run('getMyData', {}, b);
  const inv = bd.notifications.find(n => n.type === 'invitation');
  ok(inv && inv.inviteId && bd.trips.length === 0 && bd.notifications.filter(n=>n.type==='invitation').length === 1, 'Bea gets one invitation alert, trip still hidden');
  await run('respondInvite', { memberId: inv.inviteId, accept: true }, b);
  const bd2 = await run('getMyData', {}, b);
  ok(bd2.trips.length === 1 && bd2.expenses.length === 1 && bd2.packing.length === 3 && bd2.activities.length === 2, 'after accepting, Bea loads the trip, expense, packing, itinerary');
  ok(!bd2.notifications.find(n => n.inviteId), 'invitation no longer shows Accept/Decline');
  const bReads = await new Parse.Query('Expense').find({ sessionToken: b.getSessionToken() });
  ok(bReads.length === 1, 'Bea can read trip rows through the updated ACL');
  await run('saveExpense', { expense: { id: 'e3', tripId: 'tripA1', amountMinor: 2500, currency: 'USD', category: 'transport', spentAt: plus(4), rate: 1 } }, b);
  await rejects(run('deleteTrip', { tripId: 'tripA1' }, b), 'member cannot delete the trip');
  await rejects(run('deleteExpense', { expenseId: 'e1' }, b), 'member cannot delete someone else’s expense');
  await rejects(run('saveTrip', { trip: { ...trip, title: 'mine now' } }, b), 'member cannot edit the trip');

  const trows = await new Parse.Query('Trip').find({ useMasterKey: true });
  ok(trows[0].get('spentMinor') === 3571, 'trip spent total recalculated (1071 + 2500)');

  // Remove member
  const ad = await run('getMyData', {}, a);
  const bea = ad.members.find(x => x.email === 'bea@example.com');
  ok(bea && bea.name === 'Bea' && ad.members.length === 2, 'Alex sees Bea by name on companions');
  await run('removeMember', { memberId: bea.id }, a);
  const bd3 = await run('getMyData', {}, b);
  ok(bd3.trips.length === 0, 'removed member loses access');
  const bReads2 = await new Parse.Query('Expense').find({ sessionToken: b.getSessionToken() });
  ok(bReads2.length === 0, 'removed member can no longer read trip rows');

  // Invite before sign-up
  await run('inviteMember', { member: { id: 'm3', tripId: 'tripA1', email: 'cam@example.com' } }, a);
  const c = await mk('cam@example.com', 'Cam');
  const cd = await run('getMyData', {}, c);
  ok(cd.notifications.some(n => n.inviteId), 'someone invited before signing up sees the invitation');

  // Prefs, profile, favorites, alerts
  const p = await run('savePreferences', { preferences: { homeCurrency: 'EUR', interests: ['art'], dailyActivityLimit: 3, alerts: { weather: false } } }, a);
  ok(p.homeCurrency === 'EUR' && p.alerts.weather === false && p.alerts.budget === true, 'preferences saved');
  await rejects(run('updateProfile', { name: 'Alex', email: 'bea@example.com' }, a), 'cannot take another user’s email');
  const fav = await run('toggleFavorite', { id: 'lisbon' }, a); const fav2 = await run('toggleFavorite', { id: 'gulbenkian' }, a);
  ok(fav.saved && fav2.saved, 'favorites saved');
  const ad2 = await run('getMyData', {}, a);
  ok(ad2.favorites.sort().join() === 'gulbenkian,lisbon', 'favorites load back');
  const mr = await run('markRead', { all: true }, c);
  ok(mr.marked >= 1, 'mark all read');

  // Disabled user
  const cRow = await new Parse.Query(Parse.User).get(c.id, { useMasterKey: true });
  await rejects((async()=>{ c.set('disabled', true); await c.save(null, { sessionToken: c.getSessionToken() }); })(), 'user cannot set disabled on themselves');
  cRow.set('disabled', true); await cRow.save(null, { useMasterKey: true });
  await rejects(Parse.User.logIn('cam@example.com', 'password123'), 'disabled user cannot log in');
  await rejects(run('getMyData', {}, c), 'disabled user’s old session is refused');

  // Delete trip
  await run('deleteTrip', { tripId: 'tripA1' }, a);
  const left = await Promise.all(['Trip','TripMember','Expense','PackingItem','Activity','ItineraryDay'].map(k => new Parse.Query(k).count({ useMasterKey: true })));
  ok(left.every(n => n === 0), 'deleting a trip removes everything that belongs to it');

  // ---------- Phase 3: travel APIs (sample responses from tests/fakeApis.js) ----------
  console.log('\n  Phase 3: travel APIs');
  const err = async (p) => { try { await p; return null; } catch (e) { return e.message; } };
  const s1 = await run('searchDestinations', { query: 'Lisbon' }, a);
  ok(s1.destinations[0].id === 'lisbon' && s1.destinations.some(d => d.id === 'om-5161262'), 'search reuses the sample Lisbon and adds Lisbon, Ohio');
  const s2 = await run('searchDestinations', { query: 'Porto' }, a);
  ok(s2.destinations.length === 1 && s2.destinations[0].id === 'om-2735943' && s2.destinations[0].code === 'POR', 'search keeps cities only and makes a trip-pass code (POR)');
  ok(/City search is unavailable/.test(await err(run('searchDestinations', { query: 'Failtown' }, a))), 'API error gives a clear message');
  ok(/Enter a city name|2|characters/.test(await err(run('searchDestinations', { query: 'a' }, a)) || ''), 'too-short search is rejected');
  await rejects(run('searchDestinations', { query: 'Porto' }), 'signed-out callers cannot search');

  const pd = await run('getDestination', { id: 'om-2735943' }, a);
  ok(/second largest city/.test(pd.destination.summary) && pd.destination.imageUrl.startsWith('https://') && pd.destination.wikiUrl.includes('wikipedia.org'), 'destination gets Wikipedia text, photo and link');
  ok(pd.forecast && pd.forecast.days.length === 16 && typeof pd.forecast.days[0].high === 'number', 'destination gets a 16-day forecast');
  ok(Array.isArray(pd.holidays) && pd.holidays.length === 4 && pd.holidays[0].name === 'Freedom Day', 'holidays load through the Nager.Date fallback URL');
  await run('searchDestinations', { query: 'Paris' }, a);
  const tx = await run('getDestination', { id: 'om-4717560' }, a);
  ok(/Lamar County, Texas/.test(tx.destination.summary), 'Paris, Texas gets its own article, not the one about Paris, France');
  await run('getDestination', { id: 'om-2735943' }, a);
  const logs = await new Parse.Query('ApiLog').limit(1000).find({ useMasterKey: true });
  ok(logs.some(l => l.get('cacheHit')) && logs.some(l => l.get('outcome') === 'ok' && !l.get('cacheHit')), 'calls are logged, and repeat calls come from the cache');
  ok(logs.some(l => l.get('provider') === 'geocoding' && l.get('outcome') === 'error' && l.get('httpStatus') === 500), 'the failed call is logged with its status');
  ok(/unavailable right now/.test(await err(run('getDestination', { id: 'om-2735943', simulateFailure: true }, a))), 'Simulate API failure makes the call fail with a usable message');
  const simLogs = await new Parse.Query('ApiLog').equalTo('outcome', 'simulated').count({ useMasterKey: true });
  ok(simLogs >= 1, 'simulated failures are logged');
  await rejects(new Parse.Query('ApiLog').find({ sessionToken: a.getSessionToken() }), 'normal users cannot read the API log');

  const rec = await run('recommendAttractions', { destinationId: 'om-2735943' }, a);
  const names = rec.attractions.map(x => x.name);
  ok(rec.attractions.length === 6 && !names.includes(undefined), `OpenStreetMap places saved: named, no duplicates (${rec.attractions.length})`);
  const museum = rec.attractions.find(x => x.name === 'Museu Nacional Soares dos Reis');
  ok(museum && museum.indoor && museum.category === 'Museum' && museum.id === 'osm-w202', 'museums are indoor; way ids use the center point');
  ok(rec.attractions.every((x, i, arr) => i === 0 || arr[i - 1].match >= x.match), 'places are ranked by match');
  const art = rec.attractions.find(x => x.name === 'Museu Nacional Soares dos Reis').match;
  await run('savePreferences', { preferences: { homeCurrency: 'USD', interests: ['nature'], dailyActivityLimit: 4 } }, a);
  const rec2 = await run('recommendAttractions', { destinationId: 'om-2735943' }, a);
  ok(rec2.attractions[0].category === 'Nature' || rec2.attractions[0].category === 'Viewpoint', 'changing interests to nature puts nature first');
  ok(rec2.attractions.find(x => x.name === 'Museu Nacional Soares dos Reis').match <= art, 'museum ranks lower for a nature fan');
  const lis = await run('recommendAttractions', { destinationId: 'lisbon' }, a);
  ok(lis.attractions.filter(x => x.name === 'Belém Tower').length === 1, 'an OSM place with a sample place’s name is not added twice');

  const at = await run('getAttraction', { id: 'osm-n101' }, a);
  ok(/Baroque church/.test(at.attraction.description) && at.destination.id === 'om-2735943', 'attraction details get Wikipedia text');

  const portoTrip = { id: 'tripP1', title: 'Porto', destinationId: 'om-2735943', startDate: plus(3), endDate: plus(6), budgetMinor: 50000, currency: 'USD', interests: ['food'] };
  await run('saveTrip', { trip: portoTrip }, a);
  const w = await run('checkWeather', { tripId: 'tripP1' }, a);
  ok(w.days.length === 4 && w.adverseDates.join() === [plus(4), plus(5)].join() && !w.beyondForecast, 'checkWeather flags the rainy days of the trip (85% and 65%)');
  await rejects(run('checkWeather', { tripId: 'tripP1' }, b), 'checkWeather refuses people not on the trip');

  const r = await run('getRates', {}, a);
  ok(r.rates.USD.EUR === 0.93362 && r.rates.EUR.USD === 1.07109 && r.date === '2026-12-17', 'today’s USD/EUR rates from Frankfurter');
  const cv = await run('convertCurrency', { amountMinor: 1000, from: 'EUR', to: 'USD', date: '2026-11-02' }, a);
  ok(cv.convertedMinor === 1071 && cv.rateDate === '2026-11-02', 'convertCurrency uses the rate of the given day');
  const ex = await run('saveExpense', { expense: { id: 'eP1', tripId: 'tripP1', amountMinor: 1000, currency: 'EUR', category: 'food', spentAt: plus(3), rate: 2 } }, a);
  ok(ex.rate === 1.07109 && ex.convertedMinor === 1071, 'saveExpense ignores the app’s rate and stores the real one');

  const md = await run('getMyData', {}, a);
  ok(md.places.destinations.some(d => d.id === 'om-2735943') && md.places.attractions.some(x => x.id === 'osm-n101'), 'getMyData includes the trip’s destination and its places');
  ok(/busy right now/.test(await err(run('searchDestinations', { query: 'Busytown' }, a))), 'a 429 gives a “busy, try again” message');
  ok(/busy right now/.test(await err(run('searchDestinations', { query: 'Madrid' }, a))), 'after a 429 the API rests instead of being called again');
  ok((await run('searchDestinations', { query: 'Lisbon' }, a)).destinations.length === 2, 'cached searches still work while the API rests');
  await run('deleteTrip', { tripId: 'tripP1' }, a);

  // ---------- Phase 4: business functions, push, jobs, admin ----------
  console.log('\n  Phase 4: business functions, push alerts, jobs, admin');
  const master = { useMasterKey: true };
  const notes = (user, extra = (q) => q) => extra(new Parse.Query('Notification').equalTo('recipient', user)).find(master);
  await rejects(run('registerDevice', { expoToken: 'not-a-token', platform: 'ios' }, a), 'registerDevice rejects a malformed token');
  await run('registerDevice', { expoToken: 'ExponentPushToken[alex1]', platform: 'ios' }, a);
  await run('registerDevice', { expoToken: 'ExponentPushToken[bea1]', platform: 'android' }, b);
  ok((await new Parse.Query('DeviceToken').equalTo('active', true).count(master)) === 2, 'two phones registered for push');

  // Trip starting in 3 days with Bea as a member
  const t4 = { id: 'tripJ1', title: 'Porto in 3', destinationId: 'om-2735943', startDate: plus(3), endDate: plus(5), budgetMinor: 10000, currency: 'USD', interests: ['museums'] };
  await run('saveTrip', { trip: t4 }, a);
  const inv4 = await run('inviteTripMember', { member: { id: 'mJ1', tripId: 'tripJ1', email: 'bea@example.com' } }, a);
  ok(inv4.status === 'invited', 'inviteTripMember (spec name) works');
  const beaInvites = await notes(b, (q) => q.equalTo('type', 'invitation').equalTo('status', 'sent'));
  ok(beaInvites.length >= 1 && Object.keys(beaInvites[0].get('tickets') || {}).length === 1, 'the invitation is pushed to Bea’s phone and the Expo ticket is saved');
  const beaData = await run('getMyData', {}, b);
  await run('respondInvite', { memberId: beaData.notifications.find((n) => n.inviteId).inviteId, accept: true }, b);

  // 80% budget alert, once
  await run('saveExpense', { expense: { id: 'eJ1', tripId: 'tripJ1', amountMinor: 5000, currency: 'USD', category: 'food', spentAt: plus(3) } }, a);
  ok((await notes(a, (q) => q.equalTo('type', 'budget'))).length === 0, 'no budget alert at 50%');
  await run('saveExpense', { expense: { id: 'eJ2', tripId: 'tripJ1', amountMinor: 3500, currency: 'USD', category: 'food', spentAt: plus(3) } }, b);
  await run('saveExpense', { expense: { id: 'eJ3', tripId: 'tripJ1', amountMinor: 1000, currency: 'USD', category: 'transport', spentAt: plus(4) } }, a);
  const budgetA = await notes(a, (q) => q.equalTo('type', 'budget'));
  const budgetB = await notes(b, (q) => q.equalTo('type', 'budget'));
  ok(budgetA.length === 1 && budgetB.length === 1 && budgetA[0].get('status') === 'sent', '80% alert goes to the owner and the member, once each, even after more spending');
  const bud = await run('calculateTripBudget', { tripId: 'tripJ1' }, b);
  ok(bud.spentMinor === 9500 && bud.percentUsed === 95 && bud.crossed80 && bud.byCategory[0].category === 'food' && bud.pace.state === 'before', 'calculateTripBudget: totals, %, categories, pace');

  // Itinerary
  const gen = await run('generateItinerary', { tripId: 'tripJ1', dailyLimit: 2 }, a);
  ok(gen.activities > 0 && gen.days === 3, `generateItinerary saved ${gen.activities} activities over 3 days`);
  const itn = await notes(a, (q) => q.equalTo('type', 'itinerary'));
  ok(itn.length === 1 && itn[0].get('url') === '/trips/tripJ1/itinerary', '“Itinerary ready” alert opens the itinerary');
  let ad4 = await run('getMyData', {}, a);
  const day1 = ad4.activities.filter((x) => x.tripId === 'tripJ1' && x.dayIndex === 1);
  ok(day1.length <= 2 && day1.every((x) => x.source === 'generated'), 'daily limit respected');
  const kept = { ...day1[0], source: 'manual', id: 'manualJ1' };
  const rest = ad4.activities.filter((x) => x.tripId === 'tripJ1' && x.id !== day1[0].id);
  await run('saveItinerary', { tripId: 'tripJ1', activities: [kept, ...rest] }, a);
  await run('generateItinerary', { tripId: 'tripJ1', dailyLimit: 2 }, a);
  ad4 = await run('getMyData', {}, a);
  ok(ad4.activities.some((x) => x.id === 'manualJ1' && x.source === 'manual'), 'regenerating keeps the activity added by hand');
  const all4 = ad4.activities.filter((x) => x.tripId === 'tripJ1');
  ok(new Set(all4.map((x) => x.attractionId)).size === all4.length, 'no place appears twice');
  const opt = await run('optimizeItinerary', { tripId: 'tripJ1', dayIndex: 1 }, b);
  ok(typeof opt.beforeKm === 'number' && opt.afterKm <= opt.beforeKm, `optimizeItinerary: ${opt.beforeKm} km → ${opt.afterKm} km`);

  // Packing
  const pk = await run('generatePackingList', { tripId: 'tripJ1' }, a);
  ok(pk.added > 5, `generatePackingList added ${pk.added} items`);
  const pk2 = await run('generatePackingList', { tripId: 'tripJ1' }, a);
  ok(pk2.added === 0 && pk2.removed === 0, 'running it again changes nothing');

  // Summary
  const sum = await run('getTripSummary', { tripId: 'tripJ1' }, b);
  ok(sum.daysUntil === 3 && sum.members.accepted === 2 && sum.packing.total > 5 && sum.activities > 0 && sum.role === 'member', 'getTripSummary aggregates the trip');
  await rejects(run('getTripSummary', { tripId: 'tripJ1' }, c), 'getTripSummary refuses people not on the trip');

  // Admin role
  await rejects(run('adminStats', {}, b), 'non-admin is refused by adminStats');
  await rejects(run('sendPushNotification', { email: 'bea@example.com', title: 'x', message: 'y' }, b), 'non-admin cannot send pushes');
  await rejects(Parse.Cloud.run('grantAdmin', { email: 'alex@example.com' }, { sessionToken: a.getSessionToken() }), 'grantAdmin needs the master key');
  await Parse.Cloud.run('grantAdmin', { email: 'alex@example.com' }, master);
  const who = await run('adminWhoAmI', {}, a);
  ok(who.email === 'alex@example.com', 'admin login check passes for an admin');

  // Jobs and duplicate prevention
  const j1 = await run('adminRunJob', { name: 'dailyTripReminders' }, a);
  ok(j1.trips >= 1 && j1.sent === 2, `trip reminder job: ${j1.sent} sent`);
  ok(j1.receipts.checked > 0 && j1.receipts.delivered === j1.receipts.checked, `receipts checked (${j1.receipts.delivered} delivered)`);
  const j1b = await run('adminRunJob', { name: 'dailyTripReminders' }, a);
  ok(j1b.sent === 0 && j1b.duplicate === 2, 'running the reminder job again sends nothing (duplicates blocked)');
  const t5 = { id: 'tripJ2', title: 'Porto now', destinationId: 'om-2735943', startDate: plus(0), endDate: plus(3), budgetMinor: 0, currency: 'USD', interests: ['food'] };
  await run('saveTrip', { trip: t5 }, a);
  await run('inviteMember', { member: { id: 'mJ2', tripId: 'tripJ2', email: 'bea@example.com' } }, a);
  const bd5 = await run('getMyData', {}, b);
  await run('respondInvite', { memberId: bd5.notifications.find((n) => n.inviteId).inviteId, accept: true }, b);
  await run('savePreferences', { preferences: { homeCurrency: 'USD', interests: ['art'], dailyActivityLimit: 4, alerts: { weather: false } } }, b);
  const w1 = await run('adminRunJob', { name: 'dailyWeatherCheck' }, a);
  ok(w1.rainy === 1 && w1.sent === 1 && w1.opted_out === 1, 'weather job: rain tomorrow → Alex alerted, Bea opted out of weather alerts');
  const rain = await notes(a, (q) => q.equalTo('type', 'weather'));
  ok(rain.length === 1 && rain[0].get('url') === '/trips/tripJ2/itinerary/edit?day=2', 'rain alert opens the rain-swap for tomorrow');
  ok((await notes(b, (q) => q.equalTo('type', 'weather'))).length === 0, 'no weather row for the opted-out user');
  const w2 = await run('adminRunJob', { name: 'dailyWeatherCheck' }, a);
  ok(w2.sent === 0 && w2.duplicate === 1, 'running the weather job again sends nothing');

  // sendPushNotification and dead tokens
  const dana = new Parse.User(); dana.set({ username: 'dana@example.com', email: 'dana@example.com', password: 'password123', displayName: 'Dana' }); await dana.signUp();
  await run('registerDevice', { expoToken: 'ExponentPushToken[Gone1]', platform: 'ios' }, dana);
  const sp = await run('sendPushNotification', { email: 'dana@example.com', title: 'Hello', message: 'Test' }, a);
  ok(sp.status === 'failed', 'push to an uninstalled app is marked failed');
  ok((await new Parse.Query('DeviceToken').equalTo('expoToken', 'ExponentPushToken[Gone1]').first(master)).get('active') === false, 'DeviceNotRegistered turns the token off');
  const sp2 = await run('sendPushNotification', { email: 'bea@example.com', title: 'Hello', message: 'From admin' }, a);
  ok(sp2.status === 'sent', 'admin push to Bea is sent');

  // Admin screens
  const st = await run('adminStats', {}, a);
  ok(st.users >= 4 && st.trips >= 2 && st.devices >= 2 && st.pushed > 0, 'admin dashboard numbers ' + JSON.stringify(st));
  const us = await run('adminListUsers', {}, a);
  ok(us.users.find((u) => u.email === 'alex@example.com').admin && us.users.some((u) => u.email === 'cam@example.com' && u.disabled), 'user list shows admins and disabled accounts');
  ok(/own account/.test(await err(run('adminSetUserDisabled', { userId: a.id, disabled: true }, a)) || ''), 'admins can’t disable themselves');
  await run('adminSetUserDisabled', { userId: dana.id, disabled: true }, a);
  await rejects(run('getMyData', {}, dana), 'a disabled user is signed out everywhere');
  const tl = await run('adminListTrips', {}, a);
  ok(tl.trips.some((x) => x.id === 'tripJ1' && x.members === 2 && x.owner === 'alex@example.com'), 'trip list');
  const bc = await run('adminBroadcast', { title: 'Maintenance', message: 'Back4App upgrade tonight' }, a);
  ok(bc.recipients >= 2 && bc.sent >= 2, `broadcast sent to ${bc.sent} people`);
  const al = await run('adminApiLogs', {}, a);
  ok(al.summary.some((x) => x.provider === 'expo-push') && al.logs.length > 0, 'API monitoring lists providers including Expo Push');
  const nh = await run('adminNotifications', {}, a);
  ok(nh.notifications.some((n) => n.type === 'budget') && nh.notifications.some((n) => n.receipt === 'delivered'), 'notification history with delivery receipts');
  await run('adminSaveSettings', { pushEnabled: false, simulateApiFailure: false }, a);
  const off = await run('sendPushNotification', { email: 'bea@example.com', title: 'Quiet', message: 'Push is off' }, a);
  ok(off.status === 'skipped', 'with push turned off in Settings, alerts are saved but not pushed');
  await run('adminSaveSettings', { pushEnabled: true, simulateApiFailure: true }, a);
  ok(/unavailable right now/.test(await err(run('searchDestinations', { query: 'Paris' }, b)) || ''), 'the admin “simulate API failure” switch affects every user');
  await run('adminSaveSettings', { pushEnabled: true, simulateApiFailure: false }, a);
  ok((await run('searchDestinations', { query: 'Paris' }, b)).destinations.length > 0, 'and turning it off restores the APIs');
  const log = await run('adminActionLog', {}, a);
  ok(['disableUser', 'broadcast', 'saveSettings', 'runJob', 'sendPushNotification'].every((x) => log.actions.some((y) => y.action === x)), 'every admin action is in the action log');
  await rejects(new Parse.Query('AdminLog').find({ sessionToken: b.getSessionToken() }), 'normal users cannot read the action log');
  await run('deleteTrip', { tripId: 'tripJ1' }, a);
  await run('deleteTrip', { tripId: 'tripJ2' }, a);

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });
