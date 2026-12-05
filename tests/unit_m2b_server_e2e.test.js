/**
 * What this file does: Executes GRAB v1.1.0 static checks (grab check + exact grab format byte parity) and spins up a live ephemeral src/studio.grab server to verify Milestone 2B HTTP APIs (/api/query/preview, /api/query-loops, /api/visibility/evaluate, /api/components, 409 component_in_use, SHA-256 rollback, detach) end-to-end.
 * What happens if deleted: Live GRAB server E2E verification for Milestone 2B routes and .grab format parity is skipped during `node --test`.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { execFileSync, spawn } from "node:child_process";

const ROOT = process.cwd();
const GRAB_BIN =
  process.env.GRAB_BIN ||
  (fs.existsSync("C:\\Program Files\\GRAB\\grab.exe")
    ? "C:\\Program Files\\GRAB\\grab.exe"
    : "C:\\Development\\grab.progress\\dist\\grab-windows-amd64.exe");

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, proc) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (proc.exitCode !== null) {
      throw new Error(`grab serve exited early with code ${proc.exitCode}`);
    }
    try {
      const r = await fetch(`${baseUrl}/_health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/_health`);
}

test("Milestone 2B: grab check and byte-for-byte canonical grab format parity across all .grab files", () => {
  assert.ok(fs.existsSync(GRAB_BIN), `Missing GRAB binary at ${GRAB_BIN}`);

  for (const mig of [
    "migrations/001_studio_schema.grab",
    "migrations/002_revisions_schema.grab",
    "migrations/003_nextgen_m2b_schema.grab",
  ]) {
    execFileSync(GRAB_BIN, ["check", "--db-config", "grab.data.json", mig], { cwd: ROOT, encoding: "utf8" });
  }
  execFileSync(GRAB_BIN, ["check", "--platform-config", "grab.platform.json", "src/studio.grab"], {
    cwd: ROOT,
    encoding: "utf8",
  });

  for (const rel of [
    "migrations/001_studio_schema.grab",
    "migrations/002_revisions_schema.grab",
    "migrations/003_nextgen_m2b_schema.grab",
    "src/studio.grab",
  ]) {
    const formatted = execFileSync(GRAB_BIN, ["format", rel], { cwd: ROOT, encoding: "utf8" }).replace(/\r\n/g, "\n");
    const actual = fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");
    assert.equal(formatted, actual, `Canonical grab format mismatch in ${rel}`);
  }
});

test("Milestone 2B: Live src/studio.grab E2E for /api/query/preview, /api/query-loops, /api/visibility/evaluate, and /api/components", async () => {
  assert.ok(fs.existsSync(GRAB_BIN), `Missing GRAB binary at ${GRAB_BIN}`);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "grex-m2b-live-"));
  let proc = null;
  try {
    for (const dir of ["src", "migrations", "views", "theme", "public"]) {
      fs.cpSync(path.join(ROOT, dir), path.join(tmp, dir), { recursive: true });
    }
    fs.mkdirSync(path.join(tmp, "storage"), { recursive: true });
    fs.writeFileSync(
      path.join(tmp, "grab.data.json"),
      JSON.stringify({ connections: { main: { driver: "sqlite", path: "storage/studio.db" } } }, null, 2)
    );
    fs.copyFileSync(path.join(ROOT, "grab.platform.json"), path.join(tmp, "grab.platform.json"));

    for (const mig of [
      "migrations/001_studio_schema.grab",
      "migrations/002_revisions_schema.grab",
      "migrations/003_nextgen_m2b_schema.grab",
    ]) {
      execFileSync(GRAB_BIN, ["migrate", "--db-config", "grab.data.json", "--allow-db", "main:migrate", mig], {
        cwd: tmp,
        encoding: "utf8",
      });
    }

    const port = await getFreePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const staticGrex = path.join(tmp, "public", "grex");
    const dsPath = path.join(tmp, "storage", "GRAB-DESIGN-SYSTEM.md");

    proc = spawn(
      GRAB_BIN,
      [
        "serve",
        "--addr",
        `127.0.0.1:${port}`,
        "--allow-scripts",
        "--db-config",
        "grab.data.json",
        "--allow-db",
        "main:read-write",
        "--platform-config",
        "grab.platform.json",
        "--allow-cache",
        "studio:read-write",
        "--static",
        "public",
        "--allow-read",
        tmp,
        "--allow-write",
        staticGrex,
        "--allow-write",
        path.join(tmp, "storage"),
        "--allow-env",
        "GREX_STATIC_DIR",
        "--allow-env",
        "GREX_DESIGN_SYSTEM_PATH",
        "src/studio.grab",
      ],
      {
        cwd: tmp,
        env: {
          ...process.env,
          GREX_STATIC_DIR: staticGrex.replace(/\\/g, "/"),
          GREX_DESIGN_SYSTEM_PATH: dsPath.replace(/\\/g, "/"),
        },
        stdio: "ignore",
      }
    );

    const health = await waitForHealth(baseUrl, proc);
    assert.equal(health.status, "ok");

    const stateRes = await fetch(`${baseUrl}/api/studio/state`).then((r) => r.json());
    const csrf = stateRes.csrf_token;
    assert.ok(csrf, "Expected CSRF token from /api/studio/state");

    const post = (p, body) =>
      fetch(`${baseUrl}${p}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: JSON.stringify(body),
      });

    // 1. Query preview (products + int64 filter + WHERE EXISTS taxonomy)
    const qpResp = await post("/api/query/preview", {
      query_descriptor: {
        source_table: "products",
        taxonomy_terms: [{ taxonomy: "category", term_slug: "guides" }],
        filters: [{ field: "price_cents", op: "gte", value: "1000" }],
        limit: 10,
        offset: 0,
      },
    });
    assert.equal(qpResp.status, 200);
    const qpData = await qpResp.json();
    assert.equal(qpData.items.length, 1);
    assert.equal(qpData.items[0].price_cents_str, "1995");
    assert.ok(qpData.compiled_sql.includes("EXISTS (SELECT 1 FROM entry_terms"));

    // Reject float value on int64 column
    const qpBad = await post("/api/query/preview", {
      query_descriptor: {
        source_table: "products",
        filters: [{ field: "price_cents", op: "eq", value: "19.95" }],
      },
    });
    assert.equal(qpBad.status, 422);

    // 2. Query loop persistence
    const qlCr = await post("/api/query-loops", {
      slug: "books-catalog",
      name: "Books Catalog",
      descriptor: { source_table: "books", limit: 10 },
    });
    assert.equal(qlCr.status, 201);
    const qlData = await qlCr.json();
    const qlId = qlData.query_loop.id;

    const qlList = await fetch(`${baseUrl}/api/query-loops`).then((r) => r.json());
    assert.ok(qlList.query_loops.some((x) => x.id === qlId));

    const qlDel = await fetch(`${baseUrl}/api/query-loops/${qlId}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrf },
    });
    assert.equal(qlDel.status, 200);

    // 3. Server-side conditional visibility evaluation (zero hidden DOM leakage)
    const visTree = {
      id: "v-sec",
      element: "Section",
      tag: "section",
      visibility_rules: { mode: "all", rules: [{ subject: "user.role", op: "eq", value: "admin" }] },
      children: [{ id: "v-p", element: "Text", props: { text: "Admin Exclusive" } }],
    };
    const visGuest = await post("/api/visibility/evaluate", {
      visibility_rules: visTree.visibility_rules,
      context: { user_role: "guest", is_authenticated: false },
      tree: visTree,
    }).then((r) => r.json());
    assert.equal(visGuest.visible, false);
    assert.equal(visGuest.rendered_html, "");

    const visAdmin = await post("/api/visibility/evaluate", {
      visibility_rules: visTree.visibility_rules,
      context: { user_role: "admin", is_authenticated: true },
      tree: visTree,
    }).then((r) => r.json());
    assert.equal(visAdmin.visible, true);
    assert.ok(visAdmin.rendered_html.includes("Admin Exclusive"));
    assert.equal(/<div/i.test(visAdmin.rendered_html), false);

    // 4. Synced <grab-component> lifecycle: create -> usage -> 409 component_in_use -> patch -> SHA-256 rollback -> detach -> delete
    const cmpCr = await post("/api/components", {
      slug: "cta-strip",
      name: "CTA Strip",
      category: "cta",
      tree: {
        id: "cta-root",
        element: "Section",
        tag: "section",
        children: [{ id: "cta-h", element: "Heading", props: { level: 2, text: "v1 CTA" } }],
      },
    });
    assert.equal(cmpCr.status, 201);
    const cmp1 = (await cmpCr.json()).component;

    const useCr = await post(`/api/components/${cmp1.id}/usages`, {
      scope_type: "template",
      scope_key: "home",
      node_id: "node-cta-1",
      overrides: {},
    });
    assert.equal(useCr.status, 201);

    const del409 = await fetch(`${baseUrl}/api/components/${cmp1.id}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrf },
    });
    assert.equal(del409.status, 409);
    const body409 = await del409.json();
    assert.equal(body409.error, "component_in_use");
    assert.equal(body409.usages.length, 1);

    const upd200 = await fetch(`${baseUrl}/api/components/${cmp1.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: JSON.stringify({
        tree: {
          id: "cta-root",
          element: "Section",
          tag: "section",
          children: [{ id: "cta-h", element: "Heading", props: { level: 2, text: "v2 CTA" } }],
        },
        change_note: "Update CTA to v2",
      }),
    });
    assert.equal(upd200.status, 200);
    const cmp2 = (await upd200.json()).component;
    assert.equal(cmp2.version, 2);

    const rb200 = await post(`/api/components/${cmp1.id}/rollback`, {
      target_sha256: cmp1.content_sha256,
    });
    assert.equal(rb200.status, 200);
    const rbBody = await rb200.json();
    assert.equal(rbBody.rolled_back_to_version, 1);
    assert.equal(rbBody.component.version, 3);
    assert.equal(rbBody.component.content_sha256, cmp1.content_sha256);

    const det200 = await post(`/api/components/${cmp1.id}/detach`, {
      scope_type: "template",
      scope_key: "home",
      node_id: "node-cta-1",
    });
    assert.equal(det200.status, 200);
    assert.equal((await det200.json()).detached, true);

    const del200 = await fetch(`${baseUrl}/api/components/${cmp1.id}`, {
      method: "DELETE",
      headers: { "X-CSRF-Token": csrf },
    });
    assert.equal(del200.status, 200);
  } finally {
    if (proc && proc.exitCode === null) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 2000);
        proc.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
        proc.kill();
      });
    }
    try {
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    } catch {
      // ignore locked temp cleanup on Windows
    }
  }
});
