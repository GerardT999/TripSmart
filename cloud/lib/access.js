/**
 * Who-can-do-what checks used by every Cloud Function (docs/permissions-matrix.md).
 * The app never writes trip data itself: functions check the caller, then save with
 * the master key on the server.
 */
const { ValidationError } = require('./validate.js');

const MK = { useMasterKey: true };
const TRIP_CHILD_CLASSES = ['ItineraryDay', 'Activity', 'Expense', 'PackingItem'];

function denied(message = 'You don’t have access to this.') {
  return new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, message);
}

/** Turns thrown errors into Parse errors the app can show. */
function wrap(handler) {
  return async (request) => {
    try {
      return await handler(request);
    } catch (err) {
      if (err instanceof ValidationError) throw new Parse.Error(Parse.Error.VALIDATION_ERROR, err.message);
      throw err;
    }
  };
}

/** Signed-in and not disabled by an admin. */
async function requireUser(request) {
  const user = request.user;
  if (!user) throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'Please sign in again.');
  await user.fetch(MK);
  if (user.get('disabled')) throw denied('This account has been disabled.');
  return user;
}

/** The app's id for an object: its clientId if the app made it, else the objectId. */
function appKey(obj) {
  return obj.get('clientId') || obj.id;
}

/** Finds an object by the app's id (clientId) or by objectId. */
async function findByKey(className, keyValue, include = []) {
  const byClient = new Parse.Query(className).equalTo('clientId', keyValue);
  const byId = new Parse.Query(className).equalTo('objectId', keyValue);
  const q = Parse.Query.or(byClient, byId);
  include.forEach((f) => q.include(f));
  return q.first(MK);
}

async function membershipOf(trip, user) {
  return new Parse.Query('TripMember').equalTo('trip', trip).equalTo('user', user).first(MK);
}

/** Owner or accepted member of the trip. Returns { trip, role }. */
async function requireTripAccess(user, tripKey) {
  const trip = await findByKey('Trip', tripKey);
  if (!trip) throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Trip not found.');
  if (trip.get('owner').id === user.id) return { trip, role: 'owner' };
  const m = await membershipOf(trip, user);
  if (m && m.get('status') === 'accepted') return { trip, role: 'member' };
  throw denied();
}

async function requireTripOwner(user, tripKey) {
  const access = await requireTripAccess(user, tripKey);
  if (access.role !== 'owner') throw denied('Only the trip owner can do this.');
  return access.trip;
}

/** Read access for the owner and accepted members; writes stay master-key only. */
async function tripAcl(trip) {
  const acl = new Parse.ACL();
  acl.setReadAccess(trip.get('owner').id, true);
  const accepted = await new Parse.Query('TripMember')
    .equalTo('trip', trip)
    .equalTo('status', 'accepted')
    .exists('user')
    .limit(100)
    .find(MK);
  accepted.forEach((m) => acl.setReadAccess(m.get('user').id, true));
  return acl;
}

/** Re-applies the trip ACL to the trip and everything that belongs to it. */
async function refreshTripAcl(trip) {
  const acl = await tripAcl(trip);
  trip.setACL(acl);
  const toSave = [trip];
  for (const className of TRIP_CHILD_CLASSES) {
    const rows = await new Parse.Query(className).equalTo('trip', trip).limit(1000).find(MK);
    rows.forEach((r) => {
      r.setACL(acl);
      toSave.push(r);
    });
  }
  const members = await new Parse.Query('TripMember').equalTo('trip', trip).limit(100).find(MK);
  members.forEach((m) => {
    const memberAcl = new Parse.ACL(acl.toJSON());
    if (m.get('user')) memberAcl.setReadAccess(m.get('user').id, true); // invitees see their own invite
    m.setACL(memberAcl);
    toSave.push(m);
  });
  await Parse.Object.saveAll(toSave, MK);
  return acl;
}

/** Writes an AdminLog row (used by admin functions in Phase 5). */
async function logAdmin(admin, action, targetClass, targetId, details = {}) {
  const row = new Parse.Object('AdminLog');
  row.set({ admin, action, targetClass, targetId, details });
  row.setACL(new Parse.ACL());
  await row.save(null, MK);
}

module.exports = {
  MK,
  TRIP_CHILD_CLASSES,
  denied,
  wrap,
  requireUser,
  appKey,
  findByKey,
  membershipOf,
  requireTripAccess,
  requireTripOwner,
  tripAcl,
  refreshTripAcl,
  logAdmin,
};
