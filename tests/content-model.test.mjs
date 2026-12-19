/**
 * The content model has to match what the site's mapper reads.
 *
 * `wfa-prototype-1/scripts/strapi-map.mjs` picks these attribute names off the
 * REST response by hand. A typo here is invisible until a build silently falls
 * back to the committed text.ts, so the contract is asserted rather than trusted.
 *
 * Run: node --test "tests/*.test.mjs"
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (...p) => readFileSync(join(root, ...p), "utf8");
const json = (...p) => JSON.parse(read(...p));

const apiTypes = () => {
  const dir = join(root, "src", "api");
  return readdirSync(dir).map((name) => ({
    name,
    schema: existsSync(join(dir, name, "content-types", name, "schema.json"))
      ? json("src", "api", name, "content-types", name, "schema.json")
      : null,
  }));
};

const component = (category, name) => {
  const p = join(root, "src", "components", category, `${name}.json`);
  return existsSync(p) ? JSON.parse(read("src", "components", category, `${name}.json`)) : null;
};

/** The contract, written from the mapper — not read out of it. */
const CONTRACT = {
  "site-setting": {
    kind: "singleType",
    fields: {
      brand: "string",
      brandSubtext: "string",
      links: "component",
      fab: "component",
      footerPaidDisclaimer: "text",
      social: "component",
    },
  },
  "home-page": {
    kind: "singleType",
    fields: {
      hero: "component",
      actionSection: "component",
      seo: "component",
      nudge: "component",
    },
  },
  "planks-page": {
    kind: "singleType",
    fields: { title: "string", choosePlankAriaLabel: "string" },
  },
  "about-page": {
    kind: "singleType",
    fields: { signTheActText: "string", readThePlanksText: "string" },
  },
  plank: {
    kind: "collectionType",
    fields: {
      number: "string",
      title: "string",
      freedom: "text",
      freedomLead: "string",
      summary: "text",
      detail: "text",
    },
  },
};

const COMPONENT_CONTRACT = {
  "shared.link": ["key", "label", "href", "external"],
  "shared.fab": ["ariaLabel", "actionButtonText", "planksButtonText"],
  "shared.social": ["facebookLabel", "instagramLabel", "deviceLabel", "messages"],
  "shared.social-messages": ["instagramApp", "instagramWeb", "cardShared", "copied", "failed"],
  "home.hero": ["eyebrow", "titleLines", "ctaText", "videoCredit"],
  "home.video-credit": ["text", "licenseLabel", "licenseHref"],
  "home.action-section": ["titleLines", "note"],
  "home.seo": ["title", "description", "ogTitle", "ogDescription"],
  "home.nudge": ["question", "yesLabel", "noLabel"],
};

test("every content type the mapper reads exists, with the right kind", () => {
  const types = apiTypes();
  for (const [name, want] of Object.entries(CONTRACT)) {
    const found = types.find((t) => t.name === name);
    assert.ok(found, `no content type "${name}" under src/api`);
    assert.ok(found.schema, `${name} has no content-types/${name}/schema.json`);
    assert.equal(found.schema.kind, want.kind, `${name} should be a ${want.kind}`);
    assert.equal(found.schema.info.singularName, name, `${name} singularName should be "${name}"`);
  }
});

test("each content type carries the attributes the mapper picks", () => {
  const byName = new Map(apiTypes().map((t) => [t.name, t.schema]));
  for (const [name, want] of Object.entries(CONTRACT)) {
    const attrs = byName.get(name)?.attributes ?? {};
    for (const [attr, type] of Object.entries(want.fields)) {
      assert.ok(attr in attrs, `${name} is missing attribute "${attr}"`);
      if (type === "component") {
        assert.equal(attrs[attr].type, "component", `${name}.${attr} should be a component`);
        assert.equal(attrs[attr].repeatable, attr === "links", `${name}.${attr} repeatable flag is wrong`);
      } else {
        assert.equal(attrs[attr].type, type, `${name}.${attr} should be ${type}`);
      }
    }
  }
});

test("every component the model points at exists and carries its fields", () => {
  for (const [id, fields] of Object.entries(COMPONENT_CONTRACT)) {
    const [category, name] = id.split(".");
    const comp = component(category, name);
    assert.ok(comp, `component ${id} is missing`);
    // The table name has to be a bare identifier. It used to be the dotted
    // component id, which Postgres reads as database.schema.table and refuses:
    //   cross-database references are not implemented: "public.shared.social_cmps"
    // tests/db-table-names.test.mjs holds the full naming rule; this keeps the
    // shape honest where the component is first checked.
    assert.match(comp.collectionName, /^components_[a-z0-9_]+$/, `${id} needs a flat table name, got "${comp.collectionName}"`);
    for (const f of fields) assert.ok(f in comp.attributes, `component ${id} is missing "${f}"`);
  }

  // and no dangling component references anywhere
  for (const { name, schema } of apiTypes()) {
    for (const [attr, def] of Object.entries(schema?.attributes ?? {})) {
      if (def.type === "component") {
        const [category, comp] = def.component.split(".");
        assert.ok(component(category, comp), `${name}.${attr} points at missing component ${def.component}`);
      }
    }
  }
});

test("the blog demo types the site never reads are gone", () => {
  const names = apiTypes().map((t) => t.name);
  for (const gone of ["article", "author", "category", "about", "global"]) {
    assert.ok(!names.includes(gone), `template demo type "${gone}" is still present`);
  }
});

test("planks carry a published flag and a stable order", () => {
  const plank = apiTypes().find((t) => t.name === "plank").schema;
  assert.equal(plank.options?.draftAndPublish, true, "planks should support draft and publish");
  assert.ok("order" in plank.attributes, "plank needs an order attribute so the seven keep their sequence");
});

// Strapi accepts a closed set of attribute types; "integer" vs "int" or
// "text" vs "textarea" fails at boot, not at review.
const KNOWN_TYPES = new Set([
  "string", "text", "richtext", "integer", "biginteger", "decimal", "float",
  "boolean", "date", "time", "datetime", "timestamp", "json", "enumeration",
  "media", "relation", "component", "dynamiczone", "uid", "password", "email",
]);

test("no attribute uses a type Strapi does not accept", () => {
  const check = (label, attributes) => {
    for (const [attr, def] of Object.entries(attributes ?? {})) {
      assert.ok(KNOWN_TYPES.has(def.type), `${label}.${attr} has unknown type "${def.type}"`);
    }
  };
  for (const { name, schema } of apiTypes()) check(name, schema?.attributes);
  for (const id of Object.keys(COMPONENT_CONTRACT)) {
    const [c, n] = id.split(".");
    check(id, component(c, n)?.attributes);
  }
});
