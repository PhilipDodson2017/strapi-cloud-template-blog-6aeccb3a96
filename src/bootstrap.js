'use strict';

/**
 * Strapi calls this once on every start, before it serves anything.
 *
 * The template shipped a seeder here: it read ../data/data.json, uploaded the
 * demo images, created the sample articles and granted the public role read
 * access to them. All of that went out with the demo content types, but the
 * require() stayed behind and crashed the app at boot:
 *
 *   Cannot find module '../data/data.json'   at src/bootstrap.js:6:58
 *
 * There is nothing to seed now. This site's copy is authored in the admin panel
 * and read at build time by an API token, so no role needs public read access
 * and no content exists before somebody types it. The file stays, empty on
 * purpose, so the next person does not wonder where bootstrap went.
 */
module.exports = async () => {};
