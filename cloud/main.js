/**
 * TripSmart Cloud Code entry point (Back4App loads this file).
 * Never put the master key in this folder: Cloud Code uses it on the server through
 * { useMasterKey: true }.
 */
require('./triggers/security.js');
require('./functions/setup.js');
require('./functions/data.js');
require('./functions/places.js');
require('./functions/admin.js');
require('./functions/business.js');
require('./functions/jobs.js');
