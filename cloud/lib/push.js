/**
 * Push notifications through the Expo Push API (docs/business-rules.md, notifications):
 * - every alert is saved as a Notification row (the in-app history), then pushed
 * - opt-outs: a user who turned an alert type off gets neither the push nor the row
 *   (invitations always get the row, so they can be accepted in the app)
 * - duplicates: one row per (recipient, dedupeKey); a second try sends nothing
 * - devices: every active DeviceToken of the user; DeviceNotRegistered turns a token off
 * - receipts: checkReceipts() reads Expo's delivery receipts (kept 24 h by Expo)
 * - admin switch: Settings › push off saves rows with status "skipped"
 */
const { postJson, getSettings } = require('./callApi.js');

const MK = { useMasterKey: true };
const SEND_URL = 'https://exp.host/--/api/v2/push/send';
const RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
const PREF_KEY = { trip_reminder: 'tripReminder', weather: 'weather', budget: 'budget', invitation: 'invitation', itinerary: 'itinerary' };

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

async function alertsOn(user, type) {
  const key = PREF_KEY[type];
  if (!key) return true;
  const prefs = await new Parse.Query('UserPreferences').equalTo('user', user).first(MK);
  const alerts = (prefs && prefs.get('alerts')) || {};
  return alerts[key] !== false;
}

/**
 * Saves and pushes one alert to one user.
 * @returns {{ status: 'sent'|'failed'|'skipped'|'duplicate'|'opted_out', notification?: Parse.Object }}
 */
async function notifyUser(user, { type, title, message, url = '/alerts', trip, dedupeKey }) {
  if (dedupeKey) {
    const dup = await new Parse.Query('Notification').equalTo('recipient', user).equalTo('dedupeKey', dedupeKey).first(MK);
    if (dup) return { status: 'duplicate', notification: dup };
  }
  const wants = await alertsOn(user, type);
  if (!wants && type !== 'invitation') return { status: 'opted_out' };

  const n = new Parse.Object('Notification');
  n.set({ recipient: user, type, title, message, url, dedupeKey: dedupeKey || undefined });
  if (trip) n.set('trip', trip);
  const acl = new Parse.ACL();
  acl.setReadAccess(user.id, true);
  n.setACL(acl);
  await n.save(null, MK);

  const settings = await getSettings();
  const tokens = await new Parse.Query('DeviceToken').equalTo('user', user).equalTo('active', true).limit(20).find(MK);
  if (!wants || !settings.pushEnabled || tokens.length === 0) {
    n.set('status', 'skipped');
    n.set('receiptStatus', !wants ? 'opted out of push' : !settings.pushEnabled ? 'push turned off by admin' : 'no registered device');
    await n.save(null, MK);
    return { status: 'skipped', notification: n };
  }

  const messages = tokens.map((t) => ({
    to: t.get('expoToken'),
    title,
    body: message,
    sound: 'default',
    data: { url, notificationId: n.id, type },
  }));
  const tickets = {};
  let anyOk = false;
  let lastError = '';
  for (const part of chunk(messages, 100)) {
    try {
      const reply = await postJson('expo-push', SEND_URL, part);
      const results = (reply && reply.data) || [];
      results.forEach((r, i) => {
        const token = part[i].to;
        if (r.status === 'ok' && r.id) {
          tickets[r.id] = token;
          anyOk = true;
        } else {
          lastError = (r.details && r.details.error) || r.message || 'error';
          if (lastError === 'DeviceNotRegistered') deactivate(token);
        }
      });
    } catch (err) {
      lastError = err.message || 'Expo Push unavailable';
    }
  }
  n.set({
    status: anyOk ? 'sent' : 'failed',
    sentAt: new Date(),
    tickets,
    expoTicketId: Object.keys(tickets)[0] || '',
    receiptStatus: anyOk ? 'pending' : lastError,
  });
  await n.save(null, MK);
  return { status: anyOk ? 'sent' : 'failed', notification: n };
}

async function deactivate(token) {
  const row = await new Parse.Query('DeviceToken').equalTo('expoToken', token).first(MK);
  if (row) {
    row.set('active', false);
    await row.save(null, MK);
  }
}

/** Reads Expo receipts for pushes sent in the last 24 hours. */
async function checkReceipts() {
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const pending = await new Parse.Query('Notification')
    .equalTo('status', 'sent')
    .equalTo('receiptStatus', 'pending')
    .greaterThan('sentAt', since)
    .limit(300)
    .find(MK);
  const byTicket = {};
  pending.forEach((n) => Object.entries(n.get('tickets') || {}).forEach(([id, token]) => (byTicket[id] = { n, token })));
  const ids = Object.keys(byTicket);
  let delivered = 0;
  let failed = 0;
  for (const part of chunk(ids, 300)) {
    let reply;
    try {
      reply = await postJson('expo-push', RECEIPTS_URL, { ids: part });
    } catch {
      continue;
    }
    const receipts = (reply && reply.data) || {};
    for (const [id, r] of Object.entries(receipts)) {
      const { n, token } = byTicket[id];
      if (r.status === 'ok') {
        n.set('receiptStatus', 'delivered');
        delivered++;
      } else {
        const error = (r.details && r.details.error) || r.message || 'error';
        n.set('receiptStatus', error);
        if (error === 'DeviceNotRegistered') await deactivate(token);
        failed++;
      }
    }
  }
  if (pending.length) await Parse.Object.saveAll(pending, MK);
  return { checked: ids.length, delivered, failed };
}

module.exports = { notifyUser, checkReceipts, SEND_URL, RECEIPTS_URL };
