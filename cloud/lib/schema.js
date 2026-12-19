/**
 * The 16 TripSmart classes with their fields, class-level permissions and indexes,
 * as listed in docs/database-schema.md and docs/permissions-matrix.md.
 * setupDatabase (functions/setup.js) applies this; it is safe to run again.
 *
 * clientId: rows the app creates carry the app's own id, so the app can show a new
 * trip or expense straight away and the server can still find it.
 */

const AUTH = { requiresAuthentication: true };
const ADMIN = { 'role:Admin': true };
const NONE = {};

/** get, find, count, create, update, delete. addField is always off. */
function clp(get, find, count, create, update, del) {
  return { get, find, count, create, update, delete: del, addField: NONE, protectedFields: { '*': [] } };
}

const TRIP_CHILD_READ = clp(AUTH, AUTH, NONE, NONE, NONE, NONE);

const CLASSES = [
  {
    name: '_User',
    fields: { displayName: 'String', disabled: 'Boolean' },
    clp: clp(AUTH, NONE, NONE, { '*': true }, AUTH, NONE),
    indexes: {},
  },
  {
    name: 'UserPreferences',
    fields: {
      user: ['Pointer', '_User'],
      interests: 'Array',
      homeCurrency: 'String',
      alerts: 'Object',
      dailyActivityLimit: 'Number',
    },
    clp: clp(AUTH, AUTH, NONE, AUTH, AUTH, NONE),
    indexes: { user_1: { _p_user: 1 } },
  },
  {
    name: 'DeviceToken',
    fields: {
      user: ['Pointer', '_User'],
      expoToken: 'String',
      platform: 'String',
      active: 'Boolean',
      lastSeenAt: 'Date',
    },
    clp: clp(NONE, NONE, NONE, NONE, NONE, NONE),
    indexes: { expoToken_1: { expoToken: 1 }, user_active: { _p_user: 1, active: 1 } },
  },
  {
    name: 'Destination',
    fields: {
      name: 'String',
      country: 'String',
      countryCode: 'String',
      code: 'String',
      region: 'String',
      latitude: 'Number',
      longitude: 'Number',
      location: 'GeoPoint',
      sourceId: 'String',
      wikiTitle: 'String',
      summary: 'String',
      imageUrl: 'String',
      wikiUrl: 'String',
      fetchedAt: 'Date',
    },
    clp: clp(AUTH, AUTH, AUTH, NONE, NONE, NONE),
    indexes: { sourceId_1: { sourceId: 1 }, name_countryCode: { name: 1, countryCode: 1 } },
  },
  {
    name: 'Attraction',
    fields: {
      destination: ['Pointer', 'Destination'],
      name: 'String',
      category: 'String',
      indoor: 'Boolean',
      location: 'GeoPoint',
      osmId: 'String',
      wikiTitle: 'String',
      description: 'String',
      durationMin: 'Number',
      interests: 'Array',
      imageUrl: 'String',
      wikiUrl: 'String',
      fetchedAt: 'Date',
    },
    clp: clp(AUTH, AUTH, AUTH, NONE, NONE, NONE),
    indexes: { osmId_1: { osmId: 1 }, destination_category: { _p_destination: 1, category: 1 } },
  },
  {
    name: 'Favorite',
    fields: {
      user: ['Pointer', '_User'],
      destination: ['Pointer', 'Destination'],
      attraction: ['Pointer', 'Attraction'],
      targetKey: 'String',
    },
    clp: clp(AUTH, AUTH, NONE, AUTH, NONE, AUTH),
    indexes: { user_targetKey: { _p_user: 1, targetKey: 1 } },
  },
  {
    name: 'Trip',
    fields: {
      clientId: 'String',
      owner: ['Pointer', '_User'],
      destination: ['Pointer', 'Destination'],
      title: 'String',
      originCode: 'String',
      originName: 'String',
      startDate: 'Date',
      endDate: 'Date',
      budgetMinor: 'Number',
      currency: 'String',
      interests: 'Array',
      spentMinor: 'Number',
      budgetWarningSentAt: 'Date',
    },
    clp: TRIP_CHILD_READ,
    indexes: { clientId_1: { clientId: 1 }, owner_startDate: { _p_owner: 1, startDate: 1 }, startDate_1: { startDate: 1 } },
  },
  {
    name: 'TripMember',
    fields: {
      clientId: 'String',
      trip: ['Pointer', 'Trip'],
      user: ['Pointer', '_User'],
      invitedEmail: 'String',
      role: 'String',
      status: 'String',
      invitedBy: ['Pointer', '_User'],
    },
    clp: TRIP_CHILD_READ,
    indexes: {
      trip_user: { _p_trip: 1, _p_user: 1 },
      trip_invitedEmail: { _p_trip: 1, invitedEmail: 1 },
      user_status: { _p_user: 1, status: 1 },
    },
  },
  {
    name: 'ItineraryDay',
    fields: { clientId: 'String', trip: ['Pointer', 'Trip'], date: 'Date', dayIndex: 'Number' },
    clp: TRIP_CHILD_READ,
    indexes: { trip_date: { _p_trip: 1, date: 1 } },
  },
  {
    name: 'Activity',
    fields: {
      clientId: 'String',
      day: ['Pointer', 'ItineraryDay'],
      trip: ['Pointer', 'Trip'],
      attraction: ['Pointer', 'Attraction'],
      startTime: 'String',
      durationMin: 'Number',
      order: 'Number',
      source: 'String',
    },
    clp: TRIP_CHILD_READ,
    indexes: { day_order: { _p_day: 1, order: 1 }, trip_1: { _p_trip: 1 } },
  },
  {
    name: 'Expense',
    fields: {
      clientId: 'String',
      trip: ['Pointer', 'Trip'],
      creator: ['Pointer', '_User'],
      amountMinor: 'Number',
      currency: 'String',
      category: 'String',
      note: 'String',
      spentAt: 'Date',
      rate: 'Number',
      rateDate: 'String',
      convertedMinor: 'Number',
    },
    clp: TRIP_CHILD_READ,
    indexes: { trip_spentAt: { _p_trip: 1, spentAt: 1 } },
  },
  {
    name: 'PackingItem',
    fields: {
      clientId: 'String',
      trip: ['Pointer', 'Trip'],
      label: 'String',
      completed: 'Boolean',
      source: 'String',
      reason: 'String',
      addedBy: ['Pointer', '_User'],
    },
    clp: TRIP_CHILD_READ,
    indexes: { trip_completed: { _p_trip: 1, completed: 1 } },
  },
  {
    name: 'Notification',
    fields: {
      recipient: ['Pointer', '_User'],
      type: 'String',
      title: 'String',
      message: 'String',
      url: 'String',
      trip: ['Pointer', 'Trip'],
      dedupeKey: 'String',
      status: 'String',
      expoTicketId: 'String',
      receiptStatus: 'String',
      tickets: 'Object',
      sentAt: 'Date',
      readAt: 'Date',
    },
    clp: clp(AUTH, AUTH, AUTH, NONE, NONE, NONE),
    indexes: {
      recipient_dedupeKey: { _p_recipient: 1, dedupeKey: 1 },
      recipient_1: { _p_recipient: 1 },
    },
  },
  {
    name: 'APICache',
    fields: { cacheKey: 'String', provider: 'String', payload: 'Object', fetchedAt: 'Date', expiresAt: 'Date' },
    clp: clp(NONE, NONE, NONE, NONE, NONE, NONE),
    indexes: { cacheKey_1: { cacheKey: 1 }, expiresAt_1: { expiresAt: 1 } },
  },
  {
    name: 'ApiLog',
    fields: {
      provider: 'String',
      endpoint: 'String',
      outcome: 'String',
      httpStatus: 'Number',
      durationMs: 'Number',
      cacheHit: 'Boolean',
      error: 'String',
    },
    clp: clp(ADMIN, ADMIN, ADMIN, NONE, NONE, NONE),
    indexes: { provider_1: { provider: 1 } },
  },
  {
    name: 'AdminLog',
    fields: {
      admin: ['Pointer', '_User'],
      action: 'String',
      targetClass: 'String',
      targetId: 'String',
      details: 'Object',
    },
    clp: clp(ADMIN, ADMIN, ADMIN, NONE, NONE, NONE),
    indexes: {}, // Parse sorts by createdAt with its own index
  },
];

module.exports = { CLASSES };
