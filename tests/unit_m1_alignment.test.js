// What this file does: Verifies Grex Theme Builder Milestone 1 alignment with grab current app (pseudo-states, WCAG AA/AAA, SHA-256 snapshot contract, icons.js, and viewport classes).
// What happens if deleted: Milestone 1 cross-repo contract parity tests for Grex Theme Builder are removed.

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createClassManager, evaluateWcagContrast } from "../theme/assets/grex.js";
import { createBuilderStore } from "../theme/assets/store.js";
import { mountBuilderStudio } from "../theme/assets/studio.js";
import { mountPreviewHost } from "../theme/assets/preview-bridge.js";
import { createGrexIcon } from "../theme/assets/icons.js";
import {
  SHARED_SNAPSHOT_FORMAT,
  buildSharedSha256Snapshot,
  verifySharedSha256Snapshot,
} from "../theme/assets/revisions.js";
import { buildDesignSystemJsonContract } from "../theme/assets/design-system.js";
import { createTestEnv } from "./helpers/dom-shim.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ELEMENTS_DOC = JSON.parse(
  fs.readFileSync(path.join(ROOT, "theme", "grex.elements.json"), "utf8")
);

test("Milestone 1: createClassManager & store support :hover, :focus, :focus-visible, and :active with undo/redo", () => {
  const mgr = createClassManager({ prefix: "grex-c-" });
  mgr.registerClass("cta", {
    base: { "background-color": "#047857", color: "#ffffff" },
    hover: { "background-color": "#065f46" },
    focus: { border: "2px solid #0284c7" },
    "focus-visible": { "box-shadow": "0 0 0 2px #0284c7" },
    active: { "background-color": "#064e3b" },
  });
  const compiled = mgr.compileCss();
  assert.match(compiled, /\.grex-c-cta\s*\{/);
  assert.match(compiled, /\.grex-c-cta:hover\s*\{/);
  assert.match(compiled, /\.grex-c-cta:focus\s*\{/);
  assert.match(compiled, /\.grex-c-cta:focus-visible\s*\{/);
  assert.match(compiled, /\.grex-c-cta:active\s*\{/);

  const store = createBuilderStore(ELEMENTS_DOC);
  store.createClass("btn-pill", { base: { padding: "0.5rem 1rem" } }, true);
  store.setClassState("hover");
  store.setBreakpointStyle({ "background-color": "#065f46" });
  assert.match(store.compiledCss.get().builderCss, /\.grex-c-btn-pill:hover/);

  assert.equal(store.undo(), true);
  assert.doesNotMatch(store.compiledCss.get().builderCss, /\.grex-c-btn-pill:hover/);
  assert.equal(store.redo(), true);
  assert.match(store.compiledCss.get().builderCss, /\.grex-c-btn-pill:hover/);
});

test("Milestone 1: evaluateWcagContrast, design-system JSON contract, and grex-sha256-v1 snapshot format", () => {
  const aaa = evaluateWcagContrast("#0f172a", "#ffffff");
  assert.equal(aaa.aaPass, true);
  assert.equal(aaa.aaaPass, true);
  assert.equal(aaa.level, "AAA");

  const fail = evaluateWcagContrast("#94a3b8", "#ffffff");
  assert.equal(fail.aaPass, false);
  assert.equal(fail.level, "FAIL");

  const store = createBuilderStore(ELEMENTS_DOC);
  const exported = store.exportDocument();
  const ds = buildDesignSystemJsonContract(exported);
  assert.equal(ds.schema_version, "grex-design-system-v1");
  assert.equal(ds.snapshot_format, SHARED_SNAPSHOT_FORMAT);
  assert.equal(ds.all_aa_pass, true);
  assert.ok(ds.contrast.length >= 8);

  const bundle = buildSharedSha256Snapshot(exported, "M1 Test Snapshot");
  assert.equal(bundle.format, "grex-sha256-v1");
  assert.match(bundle.bundle_sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(verifySharedSha256Snapshot(bundle), { ok: true });

  const tampered = structuredClone(bundle);
  tampered.summary = "Tampered";
  assert.equal(verifySharedSha256Snapshot(tampered).ok, false);
});

test("Milestone 1: createGrexIcon uses createElementNS and studio applies grex-vp-* viewport classes", () => {
  const env = createTestEnv();
  const icon = createGrexIcon("check", { doc: env.document });
  assert.equal(icon.tagName.toLowerCase(), "svg");
  assert.equal(icon.getAttribute("aria-hidden"), "true");

  const previewEnv = createTestEnv();
  const studioRoot = env.document.createElement("section");
  env.body.appendChild(studioRoot);
  const previewRoot = previewEnv.document.createElement("section");
  previewEnv.body.appendChild(previewRoot);

  const store = createBuilderStore(ELEMENTS_DOC);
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
    document: env.document,
    store,
    previewOrigin: "http://127.0.0.1:8080",
    transport: { async saveDraft() { return { ok: true }; }, async publish() { return { ok: true }; } },
  });
  studio.previewFrame.contentWindow = {
    postMessage(msg) {
      host.handleMessage({ origin: "http://127.0.0.1:8080", data: msg });
    },
  };

  assert.ok(studio.previewFrame.className.includes("grex-vp-desktop"));
  store.setBreakpoint("tablet");
  assert.ok(studio.previewFrame.className.includes("grex-vp-tablet"));
  store.setBreakpoint("mobile");
  assert.ok(studio.previewFrame.className.includes("grex-vp-mobile"));

  assert.equal(studioRoot.querySelectorAll("div").length, 0);
  assert.equal(studioRoot.innerHTMLWriteCount, 0);

  studio.dispose();
  host.dispose();
});
