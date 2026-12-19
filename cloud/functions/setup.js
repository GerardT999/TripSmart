/**
 * setupDatabase: creates or updates the 16 classes, their permissions and indexes,
 * the Admin role, and the sample places. Master key only, so the app can never call it.
 * Safe to run again: it only adds what is missing.
 *
 * Run once from your own terminal (see docs/phase2-setup.md). The master key stays in
 * your terminal; it is never stored in this repo or in the app.
 */
const { CLASSES } = require('../lib/schema.js');
const { MK } = require('../lib/access.js');
const seed = require('../lib/seedPlaces.json');

function addField(schema, name, type) {
  if (Array.isArray(type)) return schema.addPointer(name, type[1]);
  return schema.addField(name, type);
}

async function applyClass(def, report) {
  const schema = new Parse.Schema(def.name);
  let existing = null;
  try {
    existing = await schema.get();
  } catch {
    existing = null; // class doesn't exist yet
  }
  const have = existing ? existing.fields : {};
  const missing = Object.entries(def.fields).filter(([name]) => !have[name]);
  missing.forEach(([name, type]) => addField(schema, name, type));
  schema.setCLP(def.clp);
  if (existing) await schema.update();
  else await schema.save();

  // Indexes one at a time, so a plan that refuses one still gets the rest.
  const haveIndexes = (existing && existing.indexes) || {};
  const indexResults = [];
  for (const [indexName, spec] of Object.entries(def.indexes)) {
    if (haveIndexes[indexName]) continue;
    // Back4App (MongoDB) names pointer columns _p_<field>; other databases use the plain name.
    const plain = Object.fromEntries(Object.entries(spec).map(([k, dir]) => [k.replace(/^_p_/, ''), dir]));
    const attempts = JSON.stringify(plain) === JSON.stringify(spec) ? [spec] : [spec, plain];
    let error = null;
    for (const attempt of attempts) {
      try {
        const s = new Parse.Schema(def.name);
        s.addIndex(indexName, attempt);
        await s.update();
        error = null;
        break;
      } catch (err) {
        error = err;
      }
    }
    indexResults.push(error ? `${indexName} (skipped: ${error.message})` : indexName);
  }
  report.push({
    class: def.name,
    created: !existing,
    fieldsAdded: missing.map(([n]) => n),
    indexesAdded: indexResults,
  });
}

async function ensureAdminRole() {
  const existing = await new Parse.Query(Parse.Role).equalTo('name', 'Admin').first(MK);
  if (existing) return 'exists';
  const acl = new Parse.ACL();
  acl.setRoleReadAccess('Admin', true);
  const role = new Parse.Role('Admin', acl);
  await role.save(null, MK);
  return 'created';
}

function publicReadAcl() {
  const acl = new Parse.ACL();
  acl.setPublicReadAccess(true); // CLP still requires sign-in
  return acl;
}

async function seedPlaces() {
  let destinations = 0;
  let attractions = 0;
  const byKey = {};
  for (const d of seed.destinations) {
    let row = await new Parse.Query('Destination').equalTo('sourceId', d.id).first(MK);
    if (!row) {
      row = new Parse.Object('Destination');
      destinations++;
    }
    row.set({
      sourceId: d.id,
      name: d.name,
      country: d.country,
      countryCode: d.countryCode,
      code: d.code,
      latitude: d.lat,
      longitude: d.lon,
      location: new Parse.GeoPoint(d.lat, d.lon),
      summary: d.summary,
      fetchedAt: new Date(),
    });
    row.setACL(publicReadAcl());
    await row.save(null, MK);
    byKey[d.id] = row;
  }
  for (const a of seed.attractions) {
    let row = await new Parse.Query('Attraction').equalTo('osmId', a.id).first(MK);
    if (!row) {
      row = new Parse.Object('Attraction');
      attractions++;
    }
    row.set({
      osmId: a.id,
      destination: byKey[a.destinationId],
      name: a.name,
      category: a.category,
      indoor: a.indoor,
      location: new Parse.GeoPoint(a.lat, a.lon),
      description: a.description,
      durationMin: a.durationMin,
      interests: a.interests,
      fetchedAt: new Date(),
    });
    row.setACL(publicReadAcl());
    await row.save(null, MK);
  }
  return { destinationsAdded: destinations, attractionsAdded: attractions };
}

Parse.Cloud.define('setupDatabase', async (request) => {
  if (!request.master) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'Run this with the master key from your terminal.');
  }
  const classes = [];
  for (const def of CLASSES) await applyClass(def, classes);
  const adminRole = await ensureAdminRole();
  const places = await seedPlaces();
  return { ok: true, classes, adminRole, places };
});
