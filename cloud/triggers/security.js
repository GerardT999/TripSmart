/**
 * Save and login rules from docs/permissions-matrix.md that must hold even if someone
 * calls the REST API directly instead of using the app.
 */
const { MK } = require('../lib/access.js');

function ownerOnlyAcl(user) {
  const acl = new Parse.ACL();
  acl.setReadAccess(user.id, true);
  acl.setWriteAccess(user.id, true);
  return acl;
}

// _User: clients can't change `disabled`; names are trimmed.
Parse.Cloud.beforeSave(Parse.User, (request) => {
  const user = request.object;
  const original = request.original ? !!request.original.get('disabled') : false;
  if (!request.master && !!user.get('disabled') !== original) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'You can’t change this field.');
  }
  if (user.dirty('displayName')) {
    user.set('displayName', String(user.get('displayName') || '').trim().slice(0, 60));
  }
  if (user.dirty('email') && user.get('email')) {
    user.set('email', String(user.get('email')).trim().toLowerCase());
  }
});

// New users: Parse makes them publicly readable by default. Lock the row to its owner.
Parse.Cloud.afterSave(Parse.User, async (request) => {
  const user = request.object;
  const acl = user.getACL();
  if (!acl || acl.getPublicReadAccess() || acl.getPublicWriteAccess()) {
    user.setACL(ownerOnlyAcl(user));
    await user.save(null, MK);
  }
});

// Disabled accounts can't sign in.
Parse.Cloud.beforeLogin((request) => {
  if (request.object.get('disabled')) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'This account has been disabled.');
  }
});

// UserPreferences and Favorite: one row per user (or per user + target), owned by that user.
Parse.Cloud.beforeSave('UserPreferences', async (request) => {
  if (request.master) return;
  const row = request.object;
  if (!request.user) throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'Please sign in again.');
  row.set('user', request.user);
  row.setACL(ownerOnlyAcl(request.user));
  if (!row.existed()) {
    const dup = await new Parse.Query('UserPreferences').equalTo('user', request.user).first(MK);
    if (dup) throw new Parse.Error(Parse.Error.DUPLICATE_VALUE, 'Preferences already exist.');
  }
});

Parse.Cloud.beforeSave('Favorite', async (request) => {
  if (request.master) return;
  const row = request.object;
  if (!request.user) throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'Please sign in again.');
  row.set('user', request.user);
  row.setACL(ownerOnlyAcl(request.user));
  const dup = await new Parse.Query('Favorite')
    .equalTo('user', request.user)
    .equalTo('targetKey', row.get('targetKey'))
    .first(MK);
  if (dup && dup.id !== row.id) throw new Parse.Error(Parse.Error.DUPLICATE_VALUE, 'Already saved.');
});

module.exports = { ownerOnlyAcl };
