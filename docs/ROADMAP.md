# Grex Theme Builder Roadmap

**Repositories:** `urbanspress/grex-builder.progress` (active development) / `urbanspress/grex-builder.stable` (verified releases)  
**Grex Theme Builder** is the installable `mode: "visual"` GrabLab CMS theme and visual design studio powered purely by **GRAB**, **GrabLab CMS v1.0.0**, and **Grex JS v1.0.0**.

---

## `v0.1` — Visual Theme Shell, Reactive Store & Split-Screen Preview (Complete — `v0.1.0`)
- **Exclusive `mode: "visual"` Theme Package:** Valid GrabLab `theme.json` (`"mode": "visual"`, `"engine": "grex-visual"`) that deactivates any prior theme upon 1-click activation and takes 100% exclusive template rendering control.
- **Reactive `Grex JS` Editor Store (`createBuilderStore`):** Signal-backed document tree, selection state, dirty/draft tracking, and `validateElementNode()` / `auditAccessibility()` live diagnostics (zero Vue/Pinia).
- **20-Element Palette & Structure Tree:** Drag-and-drop / click-to-insert palette from `grex.elements.json` with semantic tag selection (`section`, `header`, `main`, `article`, `aside`, `footer`) and zero wrapper `<div>` bloat.
- **Deterministic Undo/Redo Command Stack:** Serializable command history (`insert`, `move`, `updateProps`, `updateStyles`, `delete`, `replaceTree`) designed for both human designers and **Grex AI** (`grab mcp`).
- **Split-Screen `GrexPreviewBridge` & Draft/Publish Sync:** Origin-checked live patching in browser memory, **Save Draft** to GrabLab `use data`, and **Publish** with `use cache` invalidation + `/static/grex/` CSS output.

---

## `v0.2` — Bricks-Style Class/Theme Inspector & Responsive Breakpoints (Complete — `v0.2.0`)
- **Global Theme & Design Token Studio:** Visual editor for `--grex-*` colors, typography scales, spacing, radii, shadows, and light/dark modes backed by `createTheme()`.
- **Reusable Class Manager:** Bricks-style reusable CSS classes backed by `createClassManager()` with per-class style editing and cascade preview.
- **Visual Responsive Breakpoints:** Desktop, Tablet, Mobile, and custom breakpoint toggles with per-device style overrides compiled to `/static/grex/tokens.css` and `/static/grex/builder.css`.

---

## `v0.3` — Conditional Theme Builder, Query Loop Builder & Dynamic Data Picker (Complete — `v0.3.0`)
**Status:** Complete & verified (`v0.3.0`; [`specifications/GREX-BUILDER-SPEC-003.md`](../specifications/GREX-BUILDER-SPEC-003.md))

- **Conditional Global Parts & Templates:** Visual design for `header`, `footer`, `home`, `single`, `archive`, `search`, and `404` templates plus reusable global parts (`card`, `hero`, `cta`) with deterministic display rules (*Entire Site*, *Front Page*, *All Posts*, *Specific Content Type*, *Specific Taxonomy/Term*, *Specific Entry Slug*, *404 Page*, *Search Results*) and conflict detection.
- **Visual Query Loop Builder:** Point-and-click configuration of GrabLab `query_entries` / `GET /api/query` loops (`content_type`, `filter_by_term`, custom fields, sorting, pagination) bound to `Grid`, `Stack`, or `Section` containers with `Grex JS v1.0.0` `ForEach` rendering and zero wrapper-`<div>` bloat.
- **Dynamic Data, Media & Menu Picker:** Visual binding to GrabLab entries (`entry.title`, `entry.slug`, `entry.published_at`, `entry.custom_fields.<key>`, `term.name`, `site.title` with `GrabDecimal`/`GrabInteger` precision), `/api/media` assets (enforcing `alt_text` / `is_decorative`), and `/api/menus` (`primary`, `footer`, `mobile`) navigation structures.

---

## `v0.4` — Revisions, Rollback & AI Design Guardrails
**Status:** Complete & verified (`v0.4.0`; [`specifications/GREX-BUILDER-SPEC-004.md`](../specifications/GREX-BUILDER-SPEC-004.md))

- **Revision History & One-Click Rollback:** Immutable snapshotted layout, conditional rule, token, and class-registry revisions (`template_revisions`) stored in GrabLab `use data` with SHA-256 content hashing, visual diff summary, `GrexPreviewBridge` historical preview, and atomic one-click rollback (creating a new forward revision) with CSS-first zero-FOUC `/static/grex/` republishing.
- **`GRAB-DESIGN-SYSTEM.md` & `grab mcp` AI Guardrails:** Auto-generated, machine- and AI-readable design-system contract describing active `--grex-*` tokens, `.grex-c-*` reusable classes, approved `grex.elements.json` patterns, and conditional template slots, paired with strict `grab mcp` / `/api/mcp` mutation guardrails (`validateElementNode()`, WCAG AA `4.5:1` contrast + `alt` `auditAccessibility()`, zero wrapper-`<div>` enforcement, and `createCommandStack` undo parity for **Groxy AI**).

---

## `v1.0.0` — Production Visual Theme & Studio Release (Complete — `v1.0.0`)
**Status:** `Approved & Frozen — Complete` ([`specifications/GREX-BUILDER-SPEC-100.md`](../specifications/GREX-BUILDER-SPEC-100.md))  
Pre-`v1.0.0` security, semantic zero-`<div>` DOM, CSS-first zero-FOUC, asset byte-parity, and `--read-only` Docker isolation audit complete (`24/24` Node tests + `5/5` live GRAB/GrabLab E2E gates passing).

- Production freeze of `theme.json` (`"version": "1.0.0"`, `mode: "visual"`), `grex.elements.json` (20 elements), `createBuilderStore`, 17-command `createCommandStack`, origin-checked `GrexPreviewBridge` v1.0, `template_revisions` + zero-FOUC CSS-first Publish/Restore, `GRAB-DESIGN-SYSTEM.md` + `POST /api/mcp/layout` AI guardrails, and hardened `--read-only` Docker templates (`deploy/docker-compose.yml` + `deploy/README.md`).
- Synchronized `v1.0.0` release assets published to `urbanspress/grex-builder.progress` and `urbanspress/grex-builder.stable`: [Grex-Builder-v1.0.0-Guide.pdf](releases/pdf/Grex-Builder-v1.0.0-Guide.pdf), `grex-builder-v1.0.0-theme.zip`, and `SHA256SUMS.txt`.

---

## `v1.1.0` — Visual Custom Email Template Mode (`mode: "email"`) & Bulletproof Inline-CSS Email Compiler

**Status:** Planned — Backwards-Compatible Minor Feature

Scope:
- **Zero-Wrapper-`<div>` Email Studio (`mode: "email"`):** Extends Grex Theme Builder with a visual email template designer backed by `--grex-*` tokens, `GRAB-DESIGN-SYSTEM.md`, and deterministic undo/redo command parity.
- **Bulletproof Inline-CSS Email Compiler:** Compiles visual layouts into responsive inline-CSS HTML (email-client-safe structural layout without `<div>` wrapper bloat in editor source) plus synchronized plain-text fallback emails compatible with **Gmail**, **Apple Mail**, and **Outlook**.
- **Ecosystem Integration:** Supplies verified email templates for **GrabLab CMS `v1.2.0`** transactional `email_outbox` events and **Groxy AI `v1.3.0`** post-purchase flows without altering frozen `v1.0.0` theme contracts.

---

## `v1.2.0` — Rich Semantic Section Templates & CSS-Only Motion Presets

**Status:** Planned — Backwards-Compatible Minor Feature

Scope:
- **Rich Semantic Section Templates (`divCount === 0`):** Adds accessible semantic patterns including `<details>` pricing/FAQ toggles, sticky glassmorphic `<nav>` headers, `<dialog>` modal drawers, and responsive bento grids built purely on `grex.elements.json` without wrapper `<div>` elements.
- **CSS-Only Motion Presets:** Adds GPU-friendly CSS-only scroll/hover transitions (`prefers-reduced-motion` compliant) so **Groxy AI** (`v1.6.0`+) can compose richer visual pages without runtime JavaScript animation bloat.

---

## `v1.3.0` — Next-Gen Milestone 1: Visual `.grab.html` Canvas, `:hover`/`:focus` Class Manager & WCAG AA/AAA Contrast Meter

**Status:** Approved — Authorized for Milestone 1 Implementation (`2026-12-05`; [`NEXTGEN-ECOSYSTEM-SPEC-001.md`](../../grab.progress/specifications/NEXTGEN-ECOSYSTEM-SPEC-001.md), `ADR-029a`; Backwards-Compatible `MINOR`)

Scope:
- **Visual `.grab.html` Canvas Parity (`grab current app` Bridge):** Click-to-select semantic landmarks (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<form>`, `<footer>`), `textContent`-only inline editing preserving `{identifier}` GRAB template bindings, pointer + keyboard drag-to-reorder blocks (`divCount === 0`, `innerHTMLWriteCount === 0`), and class-driven responsive viewport switcher (`1440px` / `768px` / `375px`, zero inline `style=""`).
- **Live `tokens.css` & `:hover`/`:focus` CSS Class Manager:** Extends `createClassManager()` with interactive `Default`, `:hover`, `:focus`, `:focus-visible`, and `:active` state tabs compiled deterministically to external `/static/grex/builder.css` alongside Light/Dark `tokens.css`.
- **Real-Time WCAG AA & AAA Contrast Meter & Single-Source SVG Icons:** Displays live contrast ratios and WCAG AA (`>= 4.5:1`) / AAA (`>= 7.0:1`) pass/fail badges across Light & Dark modes, and standardizes all studio/runtime icons on a single-source `createElementNS` SVG factory (`icons.js`).

---

## `v1.4.0` — Next-Gen Milestone 2: PostgreSQL 18 Dynamic Query Loops, Conditional Visibility & Global Synced Components

**Status:** Draft — Specification in Review ([`NEXTGEN-ECOSYSTEM-SPEC-001.md`](../../grab.progress/specifications/NEXTGEN-ECOSYSTEM-SPEC-001.md), `ADR-029b`; Backwards-Compatible `MINOR`)

Scope:
- **Visual Query Loop Builder (PostgreSQL 18 `pgx`):** Point-and-click declarative `query_descriptor` builder bound to GrabLab's parameterized PostgreSQL 18 query compiler (`WHERE EXISTS` parity, `TEXT` columns, `int64` / `ADR-025c` exact numerics, bounded `limit <= 100`, zero raw client SQL).
- **Dynamic Data Tags & Server-Side Conditional Visibility:** Point-and-click typed tags and exact `int64` formatters (`currency_usd`, `date_iso`) plus `visibility_rules` evaluated strictly server-side (zero hidden DOM leakage) with a Studio **Simulate Visibility Context** toolbar.
- **Global Synced `.grab` Components:** Master/instance component workflow backed by `global_components` & `global_component_usages`, typed prop overrides, live usage counts, non-destructive **Detach to Local Copy**, atomic `use cache` invalidation, and `createCommandStack` Undo/Redo parity.
