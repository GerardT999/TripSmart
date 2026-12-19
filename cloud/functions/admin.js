/**
 * Admin panel functions. Every one checks the Admin role on the server, so a normal
 * user's request is refused even if they call it directly (acceptance test 10).
 * Changes are written to AdminLog.
 */
const v = require('../lib/validate.js');
const { MK, wrap, requireUser, logAdmin, appKey, denied } = require('../lib/access.js');
const { clearSettingsCache, getSettings } = require('../lib/callApi.js');
const { notifyUser } = require('../lib/push.js');

const define = (name, handler) => Parse.Cloud.define(name, wrap(handler));

async function isAdmin(user) {
  const role = await new Parse.Query(Parse.Role).equalTo('name', 'Admin').equalTo('users', user).first(MK);
  return !!role;
}

async function requireAdmin(request) {
  const user = await requireUser(request);
  if (!(await isAdmin(user))) throw denied('Admins only.');
  return user;
}

const iso = (d) => (d ? d.toISOString() : null);
const page = (p) => (Number.isInteger(p) && p >= 0 ? p : 0);

/** Master key only: makes an account an admin. Run once from the API Console. */
Parse.Cloud.define('grantAdmin', async (request) => {
  if (!request.master) throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Run this with the master key.');
  const email = v.email(request.params.email);
  const user = await new Parse.Query(Parse.User).equalTo('email', email).first(MK);
  if (!user) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'No user with that email. Register in the app first.');
  const role = await new Parse.Query(Parse.Role).equalTo('name', 'Admin').first(MK);
  if (!role) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Run setupDatabase first.');
  role.getUsers().add(user);
  await role.save(null, MK);
  return { ok: true, admin: email };
});

/** The admin app calls this after login: refuses non-admins. */
define('adminWhoAmI', async (request) => {
  const user = await requireAdmin(request);
  return { id: user.id, email: user.get('email'), name: user.get('displayName') || '' };
});

define('adminStats', async (request) => {
  await requireAdmin(request);
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const count = (q) => q.count(MK);
  const [users, disabled, trips, devices, notifications, pushed, failedPush, apiCalls, apiErrors] = await Promise.all([
    count(new Parse.Query(Parse.User).exists('createdAt')), // a condition makes the count exact
    count(new Parse.Query(Parse.User).equalTo('disabled', true)),
    count(new Parse.Query('Trip').exists('createdAt')),
    count(new Parse.Query('DeviceToken').equalTo('active', true)),
    count(new Parse.Query('Notification').exists('createdAt')),
    count(new Parse.Query('Notification').equalTo('status', 'sent')),
    count(new Parse.Query('Notification').equalTo('status', 'failed')),
    count(new Parse.Query('ApiLog').greaterThan('createdAt', since)),
    count(new Parse.Query('ApiLog').greaterThan('createdAt', since).containedIn('outcome', ['error', 'timeout', 'rate_limited', 'bad_response', 'empty'])),
  ]);
  const upcoming = await count(new Parse.Query('Trip').greaterThanOrEqualTo('startDate', new Date(new Date().toISOString().slice(0, 10))));
  return { users, disabled, trips, upcoming, devices, notifications, pushed, failedPush, apiCalls24h: apiCalls, apiErrors24h: apiErrors };
});

define('adminListUsers', async (request) => {
  await requireAdmin(request);
  const q = new Parse.Query(Parse.User).descending('createdAt').limit(50).skip(page(request.params.page) * 50);
  const search = typeof request.params.search === 'string' ? request.params.search.trim().toLowerCase() : '';
  if (search) q.contains('email', search);
  const rows = await q.find(MK);
  const role = await new Parse.Query(Parse.Role).equalTo('name', 'Admin').first(MK);
  const admins = role ? new Set((await role.getUsers().query().limit(100).find(MK)).map((u) => u.id)) : new Set();
  const out = [];
  for (const u of rows) {
    out.push({
      id: u.id,
      email: u.get('email'),
      name: u.get('displayName') || '',
      createdAt: iso(u.createdAt),
      disabled: !!u.get('disabled'),
      admin: admins.has(u.id),
      trips: await new Parse.Query('Trip').equalTo('owner', u).count(MK),
    });
  }
  return { users: out };
});

define('adminSetUserDisabled', async (request) => {
  const admin = await requireAdmin(request);
  const user = await new Parse.Query(Parse.User).get(v.key(request.params.userId, 'user'), MK);
  if (user.id === admin.id) v.fail('You can’t disable your own account.');
  const disabled = request.params.disabled === true;
  user.set('disabled', disabled);
  await user.save(null, MK);
  if (disabled) {
    const sessions = await new Parse.Query(Parse.Session).equalTo('user', user).limit(100).find(MK);
    if (sessions.length) await Parse.Object.destroyAll(sessions, MK); // signs them out everywhere
  }
  await logAdmin(admin, disabled ? 'disableUser' : 'enableUser', '_User', user.id, { email: user.get('email') });
  return { id: user.id, disabled };
});

/** Trip metadata only: no expenses, packing or itinerary details (docs/screen-map.md, A4). */
define('adminListTrips', async (request) => {
  await requireAdmin(request);
  const rows = await new Parse.Query('Trip').include(['owner', 'destination']).descending('startDate').limit(50).skip(page(request.params.page) * 50).find(MK);
  const out = [];
  for (const t of rows) {
    out.push({
      id: appKey(t),
      title: t.get('title'),
      owner: t.get('owner') ? t.get('owner').get('email') : '',
      destination: t.get('destination') ? `${t.get('destination').get('name')}, ${t.get('destination').get('countryCode')}` : '',
      startDate: iso(t.get('startDate')),
      endDate: iso(t.get('endDate')),
      currency: t.get('currency'),
      members: await new Parse.Query('TripMember').equalTo('trip', t).equalTo('status', 'accepted').count(MK),
    });
  }
  return { trips: out };
});

/** Broadcast push to every user with an active device. */
define('adminBroadcast', async (request) => {
  const admin = await requireAdmin(request);
  const title = v.text(request.params.title, 'a title', { max: 60 });
  const message = v.text(request.params.message, 'a message', { max: 180 });
  const tokens = await new Parse.Query('DeviceToken').equalTo('active', true).include('user').limit(1000).find(MK);
  const users = new Map(tokens.filter((t) => t.get('user')).map((t) => [t.get('user').id, t.get('user')]));
  const stamp = Date.now();
  const counts = { recipients: users.size, sent: 0, failed: 0, skipped: 0, duplicate: 0, opted_out: 0 };
  for (const user of users.values()) {
    const r = await notifyUser(user, { type: 'admin', title, message, url: '/alerts', dedupeKey: `broadcast:${stamp}` });
    counts[r.status] = (counts[r.status] || 0) + 1;
  }
  await logAdmin(admin, 'broadcast', 'Notification', '', { title, ...counts });
  return counts;
});

define('adminApiLogs', async (request) => {
  await requireAdmin(request);
  const q = new Parse.Query('ApiLog').descending('createdAt').limit(Math.min(200, request.params.limit || 100));
  if (request.params.provider) q.equalTo('provider', String(request.params.provider));
  if (request.params.outcome) q.equalTo('outcome', String(request.params.outcome));
  const rows = await q.find(MK);
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = await new Parse.Query('ApiLog').greaterThan('createdAt', since).limit(5000).find(MK);
  const byProvider = {};
  recent.forEach((r) => {
    const p = (byProvider[r.get('provider')] = byProvider[r.get('provider')] || { provider: r.get('provider'), calls: 0, errors: 0, cacheHits: 0, totalMs: 0 });
    p.calls++;
    if (r.get('outcome') !== 'ok') p.errors++;
    if (r.get('cacheHit')) p.cacheHits++;
    p.totalMs += r.get('durationMs') || 0;
  });
  return {
    summary: Object.values(byProvider).map((p) => ({ provider: p.provider, calls: p.calls, errors: p.errors, cacheHitPct: Math.round((p.cacheHits / p.calls) * 100), avgMs: Math.round(p.totalMs / p.calls) })),
    logs: rows.map((r) => ({
      id: r.id,
      at: iso(r.createdAt),
      provider: r.get('provider'),
      endpoint: r.get('endpoint'),
      outcome: r.get('outcome'),
      httpStatus: r.get('httpStatus'),
      durationMs: r.get('durationMs'),
      cacheHit: !!r.get('cacheHit'),
      error: r.get('error') || '',
    })),
  };
});

define('adminNotifications', async (request) => {
  await requireAdmin(request);
  const rows = await new Parse.Query('Notification').include('recipient').descending('createdAt').limit(Math.min(200, request.params.limit || 100)).find(MK);
  return {
    notifications: rows.map((n) => ({
      id: n.id,
      at: iso(n.createdAt),
      recipient: n.get('recipient') ? n.get('recipient').get('email') : '',
      type: n.get('type'),
      title: n.get('title'),
      message: n.get('message'),
      status: n.get('status') || 'in-app only',
      receipt: n.get('receiptStatus') || '',
      readAt: iso(n.get('readAt')),
    })),
  };
});

define('adminGetSettings', async (request) => {
  await requireAdmin(request);
  clearSettingsCache();
  return getSettings();
});

define('adminSaveSettings', async (request) => {
  const admin = await requireAdmin(request);
  const next = { pushEnabled: request.params.pushEnabled !== false, simulateApiFailure: request.params.simulateApiFailure === true };
  await Parse.Config.save(next);
  clearSettingsCache();
  await logAdmin(admin, 'saveSettings', 'Config', '', next);
  return next;
});

define('adminActionLog', async (request) => {
  await requireAdmin(request);
  const rows = await new Parse.Query('AdminLog').include('admin').descending('createdAt').limit(100).find(MK);
  return {
    actions: rows.map((r) => ({
      id: r.id,
      at: iso(r.createdAt),
      admin: r.get('admin') ? r.get('admin').get('email') : '',
      action: r.get('action'),
      target: [r.get('targetClass'), r.get('targetId')].filter(Boolean).join(' '),
      details: r.get('details') || {},
    })),
  };
});

/** Runs a scheduled job now (demo of both jobs and of duplicate prevention). */
define('adminRunJob', async (request) => {
  const admin = await requireAdmin(request);
  const jobs = require('./jobs.js');
  const name = request.params.name;
  if (name !== 'dailyTripReminders' && name !== 'dailyWeatherCheck') v.fail('Unknown job.');
  const result = name === 'dailyTripReminders' ? await jobs.runTripReminders() : await jobs.runWeatherCheck();
  await logAdmin(admin, 'runJob', 'Job', name, result);
  return result;
});

module.exports = { requireAdmin, isAdmin };
