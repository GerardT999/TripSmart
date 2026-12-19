/**
 * Turns Parse objects into the shapes the app uses (app/src/data/types.ts).
 * Ids are the app's ids (clientId, or objectId for rows the server made).
 */
const { appKey } = require('./access.js');
const { toISODate } = require('./validate.js');

function displayName(user) {
  if (!user) return '';
  return user.get('displayName') || (user.get('email') || '').split('@')[0] || 'Traveler';
}

function userOut(user) {
  return { id: user.id, name: displayName(user), email: user.get('email') || user.get('username') || '' };
}

function tripOut(trip) {
  const dest = trip.get('destination');
  return {
    id: appKey(trip),
    title: trip.get('title'),
    ownerId: trip.get('owner').id,
    destinationId: dest && dest.get ? dest.get('sourceId') : '',
    originCode: trip.get('originCode') || '',
    originName: trip.get('originName') || '',
    startDate: toISODate(trip.get('startDate')),
    endDate: toISODate(trip.get('endDate')),
    budgetMinor: trip.get('budgetMinor') || 0,
    currency: trip.get('currency'),
    interests: trip.get('interests') || [],
  };
}

function memberOut(m, tripKey) {
  const user = m.get('user');
  const email = m.get('invitedEmail') || (user && user.get('email')) || '';
  return {
    id: appKey(m),
    tripId: tripKey,
    name: user && user.get ? displayName(user) : email.split('@')[0],
    email,
    role: m.get('role'),
    status: m.get('status'),
  };
}

function activityOut(a, tripKey) {
  const day = a.get('day');
  const attraction = a.get('attraction');
  return {
    id: appKey(a),
    tripId: tripKey,
    dayIndex: day && day.get ? day.get('dayIndex') : 1,
    attractionId: attraction && attraction.get ? attraction.get('osmId') : '',
    startTime: a.get('startTime'),
    durationMin: a.get('durationMin'),
    order: a.get('order') || 0,
    source: a.get('source'),
  };
}

function expenseOut(e, tripKey) {
  return {
    id: appKey(e),
    tripId: tripKey,
    creatorName: displayName(e.get('creator')),
    amountMinor: e.get('amountMinor'),
    currency: e.get('currency'),
    category: e.get('category'),
    note: e.get('note') || '',
    spentAt: toISODate(e.get('spentAt')),
    rate: e.get('rate'),
    rateDate: e.get('rateDate'),
    convertedMinor: e.get('convertedMinor'),
  };
}

function packingOut(p, tripKey) {
  return {
    id: appKey(p),
    tripId: tripKey,
    label: p.get('label'),
    completed: !!p.get('completed'),
    source: p.get('source'),
    reason: p.get('reason') || '',
  };
}

function notificationOut(n, inviteId) {
  const out = {
    id: n.id,
    type: n.get('type'),
    title: n.get('title'),
    message: n.get('message'),
    url: n.get('url') || '/alerts',
    createdAt: n.createdAt.toISOString(),
    readAt: n.get('readAt') ? n.get('readAt').toISOString() : null,
  };
  if (inviteId) out.inviteId = inviteId;
  return out;
}

function preferencesOut(p) {
  return {
    homeCurrency: p.get('homeCurrency') || 'USD',
    interests: p.get('interests') || [],
    dailyActivityLimit: p.get('dailyActivityLimit') || 4,
    alerts: {
      tripReminder: true,
      weather: true,
      budget: true,
      invitation: true,
      itinerary: true,
      ...(p.get('alerts') || {}),
    },
  };
}

module.exports = {
  displayName,
  userOut,
  tripOut,
  memberOut,
  activityOut,
  expenseOut,
  packingOut,
  notificationOut,
  preferencesOut,
};
