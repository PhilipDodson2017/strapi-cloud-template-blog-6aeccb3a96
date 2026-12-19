/**
 * A component's collectionName reaches Postgres verbatim, and Strapi appends a
 * suffix for the join tables. A dotted name is therefore fatal: the identifier
 * arrives as "public"."shared"."social_cmps", which Postgres reads as
 * database.schema.table and rejects:
 *
 *   cross-database references are not implemented: "public.shared.social_cmps"
 *
 * The template's own components use a flat snake_case name
 * (components_shared_media), which is the convention to hold.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
/** @type {(...p: string[]) => any} */
const read = (...p) => JSON.parse(readFileSync(join(root, ...p), "utf8"));

const categories = readdirSync(join(root, "src", "components"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const components = categories.flatMap((category) =>
  readdirSync(join(root, "src", "components", category))
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ category, file: f, schema: read("src", "components", category, f) })),
);

const apiDirs = readdirSync(join(root, "src", "api"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
const contentTypes = apiDirs
  .filter((api) => readdirSync(join(root, "src", "api", api)).includes("content-types"))
  .map((api) => ({ api, schema: read("src", "api", api, "content-types", api, "schema.json") }));

test("no database name contains a dot or a hyphen", () => {
  for (const { category, file, schema } of components) {
    const name = schema.collectionName;
    assert.ok(name, `${category}/${file} has no collectionName`);
    assert.ok(!name.includes("."), `${category}/${file}: "${name}" has a dot, which Postgres reads as a schema separator`);
    assert.ok(!name.includes("-"), `${category}/${file}: "${name}" has a hyphen, which is not a bare Postgres identifier`);
  }
  for (const { api, schema } of contentTypes) {
    assert.ok(!/[.-]/.test(schema.collectionName), `${api}: "${schema.collectionName}" is not a bare identifier`);
  }
});

test("components follow the template's table naming", () => {
  for (const { category, file, schema } of components) {
    assert.match(
      schema.collectionName,
      /^components_[a-z0-9]+(_[a-z0-9]+)*$/,
      `${category}/${file}: "${schema.collectionName}" should look like components_${category}_<name>`,
    );
    assert.ok(
      schema.collectionName.startsWith(`components_${category}_`),
      `${category}/${file}: "${schema.collectionName}" does not name its category`,
    );
  }
});

test("no two components share a table", () => {
  const seen = new Map();
  for (const { category, file, schema } of components) {
    const key = schema.collectionName;
    assert.ok(!seen.has(key), `${category}/${file} reuses the table "${key}" already taken by ${seen.get(key)}`);
    seen.set(key, `${category}/${file}`);
  }
});
