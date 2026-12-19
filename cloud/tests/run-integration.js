/**
 * Starts a throwaway Postgres + Parse Server on this computer with our Cloud Code,
 * runs tests/integration.js against it, then shuts everything down.
 * Nothing touches Back4App. Run: npm run test:integration
 */
const path = require('path');
const os = require('os');
const fs = require('fs');
const { spawn } = require('child_process');
const express = require('express');
const { ParseServer } = require('parse-server');

(async () => {
  process.env.TRIPSMART_FAKE_APIS = '1'; // sample API responses, see tests/fakeApis.js
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const dir = process.env.PG_DATA_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'tripsmart-pg-'));
  const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'postgres', password: 'pw', port: 54329, persistent: false, onLog: () => {} });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('parse');

  const api = new ParseServer({
    databaseURI: 'postgres://postgres:pw@localhost:54329/parse',
    cloud: path.join(__dirname, '..', 'main.js'),
    appId: 'test-app',
    masterKey: 'test-master', // local test server only, not a real key
    javascriptKey: 'test-js',
    serverURL: 'http://localhost:1337/parse',
    allowClientClassCreation: false,
    enforcePrivateUsers: true,
    silent: true, // expected errors would flood the output
  });
  await api.start();
  const app = express();
  app.use('/parse', api.app);
  const server = app.listen(1337);

  const code = await new Promise((resolve) => {
    spawn(process.execPath, [path.join(__dirname, 'integration.js')], { stdio: 'inherit' }).on('exit', resolve);
  });
  server.close();
  // Parse's database pool complains when Postgres stops under it; that's expected here.
  process.removeAllListeners('uncaughtException');
  process.on('uncaughtException', () => {});
  await api.handleShutdown().catch(() => {});
  await pg.stop().catch(() => {});
  process.exit(code);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
