/**
 * Strapi runs src/bootstrap.js on every start. The template shipped a seeder
 * there that required ../data/data.json and created the demo blog entries; both
 * were removed with the demo content types, and the leftover require() crashed
 * the app before it could serve a single request:
 *
 *   Cannot find module '../data/data.json'  at /opt/app/src/bootstrap.js:6:58
 *
 * A build that cannot boot is worse than a build with no seed, so bootstrap must
 * stay loadable and do nothing.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("..", import.meta.url));
const SRC = readFileSync(join(root, "src", "bootstrap.js"), "utf8");

test("bootstrap does not require the seed data that was deleted", () => {
  // scoped to the require: the file's comment explains the history and names the
  // missing path, which is worth keeping
  assert.ok(
    !/require\(\s*['"][^'"]*data\.json['"]\s*\)/.test(SRC),
    "bootstrap still requires a seed file that no longer exists",
  );
});

test("bootstrap holds no reference to the deleted demo content types", () => {
  for (const type of ["article", "category", "author", "global", "about"]) {
    assert.ok(
      !new RegExp(`api::${type}\\.${type}`).test(SRC),
      `bootstrap still talks to the deleted type api::${type}.${type}`,
    );
  }
});

test("bootstrap loads and runs with no database", async () => {
  // this is the exact failure the deploy hit: require() throwing at load time
  const bootstrap = require(join(root, "src", "bootstrap.js"));
  assert.equal(typeof bootstrap, "function", "bootstrap must export a function");
  await bootstrap({ strapi: {} });
});
