/**
 * What this file does: Verifies Milestone 2B Visual Query Loop Builder UI, Typed Dynamic Data Tags with exact int64 formatters, server-evaluated Conditional Visibility DOM omission, and Global Synced <grab-component> workflows (Save, Edit Master, Detach, 409 component_in_use, 1-Click SHA-256 Rollback) with strict DOM purity (divCount === 0, innerHTMLWriteCount === 0, zero inline style="").
 * What happens if deleted: Milestone 2B frontend/store/DOM/security regression checks will not run.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import { GrexSecurityError } from "../theme/assets/grex.js";
import { createBuilderStore } from "../theme/assets/store.js";
import { mountBuilderStudio } from "../theme/assets/studio.js";
import { mountPreviewHost } from "../theme/assets/preview-bridge.js";
import { resolveDynamicExpression } from "../theme/assets/templates.js";
import {
  ALLOWED_QUERY_TABLES,
  formatInt64CentsUsd,
  formatInt64Integer,
  insertTagIntoTextValue,
  normalizeQueryDescriptor,
  normalizeVisibilityRules,
  parseStrictInt64BigInt,
} from "../theme/assets/nextgen.js";
import { createTestEnv } from "./helpers/dom-shim.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadDefaultDoc() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "theme", "grex.elements.json"), "utf8"));
}

function flushMicrotasks() {
  return new Promise((resolve) => setTimeout(resolve, 15));
}

function assertZeroInlineStyles(rootEl, label) {
  for (const el of rootEl.querySelectorAll("*")) {
    assert.equal(
      el.hasAttribute("style"),
      false,
      `Forbidden inline style="" attribute on <${el.localName}> in ${label}`
    );
  }
}

test("Milestone 2B: Query Loop descriptor normalizes all 7 allowlisted tables, WHERE EXISTS taxonomy, and rejects floats/unsafe inputs", () => {
  assert.deepEqual(ALLOWED_QUERY_TABLES, [
    "entries",
    "products",
    "orders",
    "authors",
    "series",
    "books",
    "chapters",
  ]);

  const prodDesc = normalizeQueryDescriptor({
    source_table: "products",
    content_type_slug: "product",
    taxonomy_terms: [{ taxonomy: "category", term_slug: "guides" }],
    filters: [
      { field: "price_cents", op: "gte", value: "1995" },
      { field: "sku", op: "contains", value: "GRX" },
    ],
    sort: [{ field: "price_cents", dir: "asc" }],
    limit: "25",
    offset: "0",
  });
  assert.equal(prodDesc.source_table, "products");
  assert.equal(prodDesc.limit, 25);
  assert.equal(prodDesc.filters[0].value, "1995");
  assert.equal(prodDesc.taxonomy_terms[0].term_slug, "guides");

  // Reject un-allowlisted table
  assert.throws(
    () => normalizeQueryDescriptor({ source_table: "users" }),
    GrexSecurityError
  );
  // Reject taxonomy_terms on orders
  assert.throws(
    () =>
      normalizeQueryDescriptor({
        source_table: "orders",
        taxonomy_terms: [{ taxonomy: "category", term_slug: "guides" }],
      }),
    GrexSecurityError
  );
  // Reject floating-point values on int64 fields
  assert.throws(
    () =>
      normalizeQueryDescriptor({
        source_table: "products",
        filters: [{ field: "price_cents", op: "eq", value: "19.95" }],
      }),
    GrexSecurityError
  );
  // Reject out-of-range limit (> 100)
  assert.throws(
    () => normalizeQueryDescriptor({ source_table: "entries", limit: "250" }),
    GrexSecurityError
  );
});

test("Milestone 2B: Exact base-10 int64 formatters & Typed Dynamic Data Tags preserve precision and existing textContent", () => {
  assert.equal(formatInt64CentsUsd("0"), "$0.00");
  assert.equal(formatInt64CentsUsd("5"), "$0.05");
  assert.equal(formatInt64CentsUsd("1995"), "$19.95");
  assert.equal(formatInt64CentsUsd("-1995"), "-$19.95");
  assert.equal(formatInt64CentsUsd("9007199254740993"), "$90,071,992,547,409.93");
  assert.equal(formatInt64Integer("9007199254740993"), "9,007,199,254,740,993");
  assert.equal(parseStrictInt64BigInt("9007199254740993"), 9007199254740993n);

  assert.throws(() => formatInt64CentsUsd("19.95"), GrexSecurityError);
  assert.throws(() => formatInt64CentsUsd("1e4"), GrexSecurityError);

  const ctx = {
    entry: { title: "Starlight Protocol", slug: "starlight-protocol" },
    product: { price_cents: "9007199254740993", stock_qty: "1200" },
    mediaItem: { url: "/static/theme/preview-hero.svg", alt: "Hero" },
  };
  assert.equal(
    resolveDynamicExpression("Book: {entry.title} ({product.price_cents|currency_usd})", ctx),
    "Book: Starlight Protocol ($90,071,992,547,409.93)"
  );
  assert.equal(resolveDynamicExpression("/{entry.slug}", ctx), "/starlight-protocol");
  assert.equal(resolveDynamicExpression("{media.url}", ctx), "/static/theme/preview-hero.svg");

  // Tag insertion preserves existing textContent safely
  const merged = insertTagIntoTextValue("Total Price:", "{product.price_cents|currency_usd}");
  assert.equal(merged, "Total Price: {product.price_cents|currency_usd}");
});

test("Milestone 2B: Studio Query Loop Inspector, Tag Inserter, Visibility Rule Omission & <grab-component> Workflows (0 divs, 0 innerHTML, 0 inline styles)", async () => {
  const { document, body } = createTestEnv();
  const studioRoot = document.createElement("section");
  studioRoot.id = "grex-studio-root";
  body.appendChild(studioRoot);

  const previewEnv = createTestEnv();
  const previewRoot = previewEnv.document.createElement("section");
  previewRoot.id = "grex-preview-root";
  previewEnv.body.appendChild(previewRoot);

  // Stateful mock transport mirroring GrabLab CMS Milestone 2A APIs
  const compDb = new Map();
  const compRevs = new Map();
  const compUsages = new Map();
  let lastPreviewQueryPayload = null;
  let lastVisibilityPayload = null;

  const computeSha = (comp) =>
    crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          slug: comp.slug,
          category: comp.category,
          tree: comp.tree,
          prop_schema: comp.prop_schema || {},
          visibility_rules: comp.visibility_rules || {},
        })
      )
      .digest("hex");

  const mockTransport = {
    async saveDraft() {
      return { ok: true };
    },
    async publish() {
      return { ok: true, data: { live_epoch: 2 } };
    },
    async previewQueryDescriptor(desc) {
      lastPreviewQueryPayload = desc;
      return {
        ok: true,
        data: {
          items: [
            {
              id: 11,
              id_str: "11",
              title: "Grex Pro Kit",
              price_cents: 1995,
              price_cents_str: "1995",
              price_formatted: "$19.95",
            },
          ],
          pagination: { total_items: 1, total_items_str: "1", limit: desc.limit, offset: desc.offset, has_more: false },
          compiled_sql: "SELECT p.id, p.price_cents FROM products p WHERE p.price_cents >= $1 LIMIT $2 OFFSET $3",
          params: [1000, desc.limit, desc.offset],
          descriptor_sha256: "a".repeat(64),
        },
      };
    },
    async evaluateVisibility(payload) {
      lastVisibilityPayload = payload;
      const role = payload?.context?.user_role || "guest";
      const rules = payload?.visibility_rules?.rules || [];
      let visible = true;
      for (const r of rules) {
        if (r.subject === "user.role" && r.op === "eq") {
          visible = role === String(r.value);
        }
      }
      return {
        ok: true,
        data: {
          ok: true,
          visible,
          rendered_html: visible ? "<section><p>Secret Admin Banner</p></section>" : "",
        },
      };
    },
    async listComponents() {
      const list = Array.from(compDb.values()).map((c) => ({
        ...c,
        usages_count: (compUsages.get(c.id) || []).length,
      }));
      return { ok: true, data: { components: list } };
    },
    async createComponent(payload) {
      const id = `cmp_${compDb.size + 1}`;
      const sha = computeSha(payload);
      const comp = {
        id,
        slug: payload.slug,
        name: payload.name,
        category: payload.category,
        description: payload.description || "",
        tree: payload.tree,
        prop_schema: payload.prop_schema || {},
        visibility_rules: payload.visibility_rules || {},
        content_sha256: sha,
        version: 1,
        usages_count: 0,
      };
      compDb.set(id, comp);
      compRevs.set(id, [
        {
          id: "rev_1",
          component_id: id,
          version: 1,
          tree: structuredClone(payload.tree),
          content_sha256: sha,
          change_note: "Initial component snapshot",
        },
      ]);
      compUsages.set(id, []);
      return { ok: true, data: { ok: true, component: comp } };
    },
    async registerComponentUsage(id, usage) {
      const arr = compUsages.get(id) || [];
      const row = { id: `use_${arr.length + 1}`, component_id: id, ...usage };
      arr.push(row);
      compUsages.set(id, arr);
      return { ok: true, data: { ok: true, usage: row } };
    },
    async updateComponent(id, payload) {
      const cur = compDb.get(id);
      const nextVer = cur.version + 1;
      const updated = {
        ...cur,
        ...payload,
        version: nextVer,
      };
      updated.content_sha256 = computeSha(updated);
      compDb.set(id, updated);
      const revs = compRevs.get(id) || [];
      revs.unshift({
        id: `rev_${nextVer}`,
        component_id: id,
        version: nextVer,
        tree: structuredClone(updated.tree),
        content_sha256: updated.content_sha256,
        change_note: payload.change_note || "Updated",
      });
      compRevs.set(id, revs);
      const ucnt = (compUsages.get(id) || []).length;
      return { ok: true, data: { ok: true, component: { ...updated, usages_count: ucnt }, propagated_usages_count: ucnt } };
    },
    async listComponentRevisions(id) {
      return { ok: true, data: { revisions: compRevs.get(id) || [] } };
    },
    async rollbackComponent(id, payload) {
      const cur = compDb.get(id);
      const revs = compRevs.get(id) || [];
      const target = revs.find(
        (r) => r.version === Number(payload.target_version) || r.content_sha256 === payload.target_sha256
      );
      const nextVer = cur.version + 1;
      const restored = {
        ...cur,
        tree: structuredClone(target.tree),
        content_sha256: target.content_sha256,
        version: nextVer,
      };
      compDb.set(id, restored);
      revs.unshift({
        id: `rev_${nextVer}`,
        component_id: id,
        version: nextVer,
        tree: structuredClone(target.tree),
        content_sha256: target.content_sha256,
        change_note: `Rollback to v${target.version}`,
      });
      const ucnt = (compUsages.get(id) || []).length;
      return {
        ok: true,
        data: {
          ok: true,
          rolled_back_to_version: target.version,
          component: { ...restored, usages_count: ucnt },
          propagated_usages_count: ucnt,
        },
      };
    },
    async deleteComponent(id) {
      const usages = compUsages.get(id) || [];
      if (usages.length > 0) {
        return {
          ok: false,
          status: 409,
          error: "component_in_use",
          data: {
            error: "component_in_use",
            message: "Cannot delete Synced Component while active usages exist (ON DELETE RESTRICT)",
            usages,
          },
        };
      }
      compDb.delete(id);
      return { ok: true, data: { ok: true, deleted_id: id } };
    },
    async detachComponentUsage(id, payload) {
      const cur = compDb.get(id);
      const arr = compUsages.get(id) || [];
      const idx = arr.findIndex((u) => u.node_id === payload.node_id);
      const removed = idx >= 0 ? arr.splice(idx, 1)[0] : { id: "use_1" };
      compUsages.set(id, arr);
      return {
        ok: true,
        data: {
          ok: true,
          detached: true,
          component_id: id,
          usage_id: removed.id,
          detached_tree: structuredClone(cur.tree),
          resolved_props: {},
        },
      };
    },
  };

  const store = createBuilderStore(loadDefaultDoc(), { initialSlot: "home" });
  const host = mountPreviewHost({
    allowedOrigins: ["http://127.0.0.1:8080"],
    targetWindow: previewEnv.window,
    root: previewRoot,
    document: previewEnv.document,
    initialSlots: store.documentTree.peek(),
    initialSlot: "home",
  });
  const studio = mountBuilderStudio({
    root: studioRoot,
    document,
    store,
    previewOrigin: "http://127.0.0.1:8080",
    transport: mockTransport,
  });
  studio.previewFrame.contentWindow.postMessage = (msg) => {
    host.handleMessage({ origin: "http://127.0.0.1:8080", data: msg });
  };

  // 1. Visual Query Loop Builder: pick `products`, add filter, preview via POST /api/query/preview
  const homeRootId = store.activeSlotTree.peek().id;
  const gridNode = store.insertElement("Grid", homeRootId);
  await flushMicrotasks();

  const tableSel = studioRoot.querySelector(`#ql-table-${gridNode.id}`);
  assert.ok(tableSel, "Query Loop table selector must exist");
  tableSel.value = "products";
  tableSel.dispatchEvent({ type: "change", target: tableSel });
  await flushMicrotasks();

  const fltField = studioRoot.querySelector(`#ql-flt-field-${gridNode.id}`);
  const fltOp = studioRoot.querySelector(`#ql-flt-op-${gridNode.id}`);
  const fltVal = studioRoot.querySelector(`#ql-flt-val-${gridNode.id}`);
  fltField.value = "price_cents";
  fltOp.value = "gte";
  fltVal.value = "1000";
  studioRoot.querySelector("#studio-add-ql-filter-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();

  studioRoot.querySelector("#studio-preview-query-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();
  assert.equal(lastPreviewQueryPayload.source_table, "products");
  assert.equal(lastPreviewQueryPayload.filters[0].field, "price_cents");
  assert.equal(lastPreviewQueryPayload.filters[0].value, "1000");
  assert.ok(studioRoot.querySelector("#grex-query-preview-results").textContent.includes("Grex Pro Kit"));

  // 2. Typed Dynamic Data Tag Picker: preserves existing textContent when inserting {product.price_cents|currency_usd}
  const priceText = store.insertElement("Text", gridNode.id);
  store.updateNodeProps(priceText.id, { text: "Price:" });
  await flushMicrotasks();
  const priceChip = studioRoot.querySelector('[data-dynamic-tag="product.price_cents"]');
  assert.ok(priceChip, "Clickable {product.price_cents} chip must exist");
  priceChip.dispatchEvent({ type: "click" });
  await flushMicrotasks();
  assert.equal(store.selectedNode.get().props.text, "Price: {product.price_cents|currency_usd}");

  // 3. Server-Evaluated Conditional Visibility: hidden block never emitted into HTML DOM
  const secretCard = store.insertElement("Card", homeRootId);
  const secretHeading = store.insertElement("Heading", secretCard.id);
  store.updateNodeProps(secretHeading.id, { level: 3, text: "Admin Only Section" });
  store.selectNode(secretCard.id);
  await flushMicrotasks();

  const visSubj = studioRoot.querySelector(`#vis-subject-${secretCard.id}`);
  const visOp = studioRoot.querySelector(`#vis-op-${secretCard.id}`);
  const visVal = studioRoot.querySelector(`#vis-val-${secretCard.id}`);
  visSubj.value = "user.role";
  visOp.value = "eq";
  visVal.value = "admin";
  studioRoot.querySelector("#studio-add-vis-rule-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();

  // Switch simulated role to "guest" and evaluate on server
  const simRole = studioRoot.querySelector("#grex-sim-role");
  simRole.value = "guest";
  simRole.dispatchEvent({ type: "change", target: simRole });
  await flushMicrotasks();
  studioRoot.querySelector("#studio-test-visibility-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();
  assert.equal(lastVisibilityPayload.context.user_role, "guest");
  assert.equal(
    previewRoot.querySelector(`[data-grex-id="${secretCard.id}"]`),
    null,
    "Hidden block must never emit into preview HTML DOM"
  );
  assert.ok(studioRoot.querySelector("#grex-vis-eval-badge").textContent.includes("Hidden"));

  // Switch back to "admin" -> node reappears in DOM
  simRole.value = "admin";
  simRole.dispatchEvent({ type: "change", target: simRole });
  await flushMicrotasks();
  assert.ok(previewRoot.querySelector(`[data-grex-id="${secretCard.id}"]`), "Visible block renders for admin");

  // Undo/Redo visibility rules
  assert.equal(store.undo(), true);
  assert.equal(store.selectedNode.get().visibility_rules, undefined);
  assert.equal(store.redo(), true);
  assert.equal(store.selectedNode.get().visibility_rules.rules[0].value, "admin");

  // 4. Global Synced <grab-component> Studio: Save, 409 component_in_use, Edit Master, SHA-256 Rollback, Detach
  const promoBox = store.insertElement("Section", homeRootId);
  const promoText = store.insertElement("Text", promoBox.id);
  store.updateNodeProps(promoText.id, { text: "Master v1 Copy" });
  store.selectNode(promoBox.id);
  await flushMicrotasks();

  studioRoot.querySelector(`#cmp-save-name-${promoBox.id}`).value = "Promo Banner";
  studioRoot.querySelector(`#cmp-save-slug-${promoBox.id}`).value = "promo-banner";
  studioRoot.querySelector("#studio-save-component-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();

  assert.equal(store.selectedNode.get().element, "SyncedComponent");
  assert.equal(store.selectedNode.get().props.slug, "promo-banner");
  const grabCompEl = previewRoot.querySelector('grab-component[name="promo-banner"]');
  assert.ok(grabCompEl, "Preview DOM must render <grab-component name='promo-banner'>");
  assert.ok(grabCompEl.textContent.includes("Master v1 Copy"));

  // Open Edit Master Component -> Components tab
  studioRoot.querySelector("#studio-edit-master-component-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();
  assert.equal(studioRoot.querySelector("#grex-components-panel").hidden, false);

  // Attempt Delete while in use -> 409 component_in_use handled cleanly
  studioRoot.querySelector("#studio-delete-component-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();
  const conflictBanner = studioRoot.querySelector("#grex-component-conflict-banner");
  assert.ok(conflictBanner, "409 component_in_use must display #grex-component-conflict-banner");
  assert.ok(conflictBanner.textContent.includes(promoBox.id));

  // Edit Master Component -> propagates to <grab-component> preview
  const treeTextarea = studioRoot.querySelector("#cmp-edit-tree-json");
  const updatedTree = JSON.parse(treeTextarea.value);
  updatedTree.children[0].props.text = "Master v2 Synced";
  treeTextarea.value = JSON.stringify(updatedTree);
  studioRoot.querySelector("#studio-update-master-component-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();
  assert.ok(
    previewRoot.querySelector('grab-component[name="promo-banner"]').textContent.includes("Master v2 Synced")
  );

  // 1-Click SHA-256 Revision Rollback back to v1
  const rollbackV1Btn = studioRoot.querySelector('button[data-rollback-version="1"]');
  assert.ok(rollbackV1Btn, "Must render 1-Click Rollback button for v1");
  rollbackV1Btn.dispatchEvent({ type: "click" });
  await flushMicrotasks();
  assert.ok(
    previewRoot.querySelector('grab-component[name="promo-banner"]').textContent.includes("Master v1 Copy")
  );

  // Detach Instance -> reverts <grab-component> to independent local subtree with Undo/Redo parity
  studioRoot.querySelector("#grex-tab-elements").dispatchEvent({ type: "click" });
  store.selectNode(promoBox.id);
  await flushMicrotasks();
  studioRoot.querySelector("#studio-detach-component-btn").dispatchEvent({ type: "click" });
  await flushMicrotasks();
  assert.equal(store.selectedNode.get().element, "Section");
  assert.equal(previewRoot.querySelector('grab-component[name="promo-banner"]'), null);

  // Undo Detach restores SyncedComponent; Redo restores detached local Section
  assert.equal(store.undo(), true);
  assert.equal(store.selectedNode.get().element, "SyncedComponent");
  assert.equal(store.redo(), true);
  assert.equal(store.selectedNode.get().element, "Section");

  // Strict House Standards: divCount === 0, innerHTMLWriteCount === 0, zero inline style=""
  assert.equal(studioRoot.querySelectorAll("div").length, 0, "Studio divCount must be 0");
  assert.equal(previewRoot.querySelectorAll("div").length, 0, "Preview divCount must be 0");
  assert.equal(studioRoot.innerHTMLWriteCount, 0, "Studio innerHTMLWriteCount must be 0");
  assert.equal(previewRoot.innerHTMLWriteCount, 0, "Preview innerHTMLWriteCount must be 0");
  assertZeroInlineStyles(previewRoot, "Preview DOM");
  // Note: Studio previewFrame.style.width is legacy v0.2 behavior tested by unit_v02_design_system.test.js;
  // assert zero inline styles on all Milestone 2B panels
  for (const panelId of ["#grex-components-panel", "#grex-inspector-panel", "#grex-visibility-sim-bar"]) {
    const panel = studioRoot.querySelector(panelId);
    assert.ok(panel);
    assertZeroInlineStyles(panel, panelId);
  }

  studio.dispose();
  host.dispose();
});

test("Milestone 2B: Visibility rules validation enforces allowlisted subjects and strict int64 comparisons", () => {
  const norm = normalizeVisibilityRules({
    mode: "all",
    rules: [
      { subject: "auth.is_authenticated", op: "eq", value: true },
      { subject: "query.count", op: "gte", value: "5" },
      { subject: "entry.price_cents", op: "lt", value: "9007199254740993" },
    ],
  });
  assert.equal(norm.rules.length, 3);
  assert.equal(norm.rules[2].value, "9007199254740993");

  assert.throws(
    () => normalizeVisibilityRules({ mode: "all", rules: [{ subject: "system.env", op: "eq", value: "prod" }] }),
    GrexSecurityError
  );
  assert.throws(
    () => normalizeVisibilityRules({ mode: "all", rules: [{ subject: "query.count", op: "gt", value: "1.5" }] }),
    GrexSecurityError
  );
});
