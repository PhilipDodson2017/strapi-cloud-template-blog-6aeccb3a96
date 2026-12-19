/**
 * Proves the admin config exposes an API-token encryption key.
 *
 * Strapi only keeps API token values viewable in the admin panel when
 * `admin.secrets.encryptionKey` resolves to a key. Without it, a token's
 * plaintext is shown once, at creation or regeneration, and never again:
 * https://docs.strapi.io/cms/features/api-tokens
 *
 * Run: node scripts/check-admin-config.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

/** Minimal stand-in for Strapi's env() helper.
 *  @param {Record<string, string>} vars */
const makeEnv = (vars) => {
  /** @param {string} key @param {any} fallback */
  const env = (key, fallback) => vars[key] ?? fallback;
  env.bool = (key, fallback) => (key in vars ? vars[key] === "true" : fallback);
  env.int = (key, fallback) => (key in vars ? Number(vars[key]) : fallback);
  env.array = (key, fallback) => (key in vars ? vars[key].split(",") : fallback);
  env.json = (key, fallback) => (key in vars ? JSON.parse(vars[key]) : fallback);
  return env;
};

/** @param {Record<string, string>} vars */
const load = (vars) => {
  delete require.cache[require.resolve("../config/admin.js")];
  return require("../config/admin.js")({ env: makeEnv(vars) });
};

// 1. with the key present, it comes through untouched
const key = "5f2b8c1e9a0d4f6b8c2e1a0d4f6b8c2e";
assert.equal(load({ ENCRYPTION_KEY: key }).secrets?.encryptionKey, key, "ENCRYPTION_KEY is not passed to admin.secrets.encryptionKey");

// 2. without it, the config still loads (no crash) and simply leaves it unset
assert.equal(load({}).secrets?.encryptionKey, undefined, "an unset ENCRYPTION_KEY must not be invented");

// 3. the existing secrets are not disturbed
const cfg = load({ ADMIN_JWT_SECRET: "jwt-secret", API_TOKEN_SALT: "salt" });
assert.equal(cfg.auth.secret, "jwt-secret", "ADMIN_JWT_SECRET should still feed auth.secret");
assert.equal(cfg.apiToken.salt, "salt", "API_TOKEN_SALT should still feed apiToken.salt");

console.log("admin config: encryption key wired, other secrets untouched");
