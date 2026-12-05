/**
 * What this file does: Renders the Milestone 2B Studio panels for Visual Query Loop Builder, Typed Dynamic Data Tag Picker, Conditional Visibility Rule Editor, and Global Synced <grab-component> Studio using pure Grex JS semantic HTML5 (zero <div>, zero innerHTML, zero inline style="").
 * What happens if deleted: Milestone 2B query preview, typed int64 tag insertion, conditional visibility rule testing, and <grab-component> master/detach/rollback UI controls fail to render.
 */

import { Heading, Text, setSafeText } from "./grex.js";
import { createGrexIcon } from "./icons.js";
import {
  ALLOWED_QUERY_TABLES,
  COMPONENT_CATEGORIES,
  QUERY_FILTER_OPERATORS,
  QUERY_TABLE_SCHEMAS,
  TYPED_DYNAMIC_TAGS,
  VISIBILITY_OPERATORS,
  VISIBILITY_SUBJECT_SPECS,
  buildDynamicTagString,
  evaluateVisibilityRulesLocal,
  formatDynamicValue,
  insertTagIntoTextValue,
  normalizeComponentSlug,
  normalizeQueryDescriptor,
  normalizeVisibilityRules,
} from "./nextgen.js";
import { resolveDynamicExpression } from "./templates.js";

function clearChildren(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

function makeHeadingWithIcon(doc, iconName, text) {
  const h = Heading({ props: { level: 3, text: "" } }, { document: doc });
  h.element.appendChild(createGrexIcon(iconName, { doc, className: "grex-inline-icon" }));
  h.element.appendChild(doc.createTextNode(` ${text}`));
  return h.element;
}

export function renderQueryLoopInspector({ doc, store, node, nid, transport, appendLabeledField }) {
  const ql = node.queryLoop || {};
  const qlSection = doc.createElement("section");
  qlSection.id = "grex-query-loop-panel";
  qlSection.className = "grex-inspector-subpanel";
  qlSection.setAttribute("aria-label", "Visual Query Loop Builder");
  qlSection.appendChild(makeHeadingWithIcon(doc, "query", "Query Loop (PostgreSQL 18 pgx)"));

  const qlToggleLbl = doc.createElement("label");
  qlToggleLbl.className = "grex-field-inline";
  const qlCheck = doc.createElement("input");
  qlCheck.type = "checkbox";
  qlCheck.id = `grex-ql-enabled-${nid}`;
  qlCheck.checked = Boolean(ql.enabled);
  const qlSpan = doc.createElement("span");
  setSafeText(qlSpan, "Bind Container to Query Loop");
  qlToggleLbl.appendChild(qlCheck);
  qlToggleLbl.appendChild(qlSpan);
  qlSection.appendChild(qlToggleLbl);

  const tableSelect = doc.createElement("select");
  for (const tbl of ALLOWED_QUERY_TABLES) {
    const opt = doc.createElement("option");
    opt.value = tbl;
    opt.textContent = QUERY_TABLE_SCHEMAS[tbl].label;
    tableSelect.appendChild(opt);
  }
  const activeTable = ALLOWED_QUERY_TABLES.includes(ql.source_table) ? ql.source_table : "entries";
  tableSelect.value = activeTable;
  appendLabeledField(qlSection, `ql-table-${nid}`, "Source Table", tableSelect);

  const tableSchema = QUERY_TABLE_SCHEMAS[activeTable];

  const ctSelect = doc.createElement("select");
  for (const [val, lbl] of [
    ["", "All Content Types"],
    ["post", "Posts (post)"],
    ["page", "Pages (page)"],
    ["product", "Products (product)"],
  ]) {
    const opt = doc.createElement("option");
    opt.value = val;
    opt.setAttribute("value", val);
    opt.textContent = lbl;
    ctSelect.appendChild(opt);
  }
  ctSelect.value = ql.content_type_slug || ql.content_type || "";
  ctSelect.disabled = !tableSchema.supportsContentType;
  appendLabeledField(qlSection, `ql-ct-${nid}`, "Content Type", ctSelect);

  // Legacy v0.3 quick term input preserved for full backwards compatibility
  const termInput = doc.createElement("input");
  termInput.type = "text";
  termInput.placeholder = "e.g. guides";
  termInput.disabled = !tableSchema.supportsTaxonomy;
  termInput.value =
    typeof ql.filter_by_term === "object" && ql.filter_by_term
      ? ql.filter_by_term.slug || ""
      : Array.isArray(ql.taxonomy_terms) && ql.taxonomy_terms[0]
        ? ql.taxonomy_terms[0].term_slug || ""
        : String(ql.filter_by_term || "");
  appendLabeledField(qlSection, `ql-term-${nid}`, "Filter by Term Slug (WHERE EXISTS)", termInput);

  // Multi-rule Taxonomy WHERE EXISTS list
  const existingTerms = Array.isArray(ql.taxonomy_terms)
    ? ql.taxonomy_terms.slice()
    : ql.filter_by_term?.slug
      ? [{ taxonomy: ql.filter_by_term.taxonomy || "category", term_slug: ql.filter_by_term.slug }]
      : [];

  if (tableSchema.supportsTaxonomy) {
    const taxBox = doc.createElement("section");
    taxBox.id = `grex-ql-taxonomy-${nid}`;
    taxBox.className = "grex-subrule-box";
    const taxRow = doc.createElement("section");
    taxRow.className = "grex-inline-controls";
    const txInput = doc.createElement("input");
    txInput.type = "text";
    txInput.id = `ql-tx-slug-${nid}`;
    txInput.placeholder = "taxonomy (category)";
    txInput.value = "category";
    txInput.setAttribute("aria-label", "Taxonomy Slug");
    const tmInput = doc.createElement("input");
    tmInput.type = "text";
    tmInput.id = `ql-tm-slug-${nid}`;
    tmInput.placeholder = "term_slug (guides)";
    tmInput.setAttribute("aria-label", "Taxonomy Term Slug");
    const addTaxBtn = doc.createElement("button");
    addTaxBtn.type = "button";
    addTaxBtn.id = "studio-add-ql-term-btn";
    setSafeText(addTaxBtn, "+ WHERE EXISTS");
    taxRow.appendChild(txInput);
    taxRow.appendChild(tmInput);
    taxRow.appendChild(addTaxBtn);
    taxBox.appendChild(taxRow);

    if (existingTerms.length > 0) {
      const termList = doc.createElement("ul");
      termList.className = "grex-binding-chips";
      for (let i = 0; i < existingTerms.length; i += 1) {
        const tf = existingTerms[i];
        const li = doc.createElement("li");
        const rmBtn = doc.createElement("button");
        rmBtn.type = "button";
        setSafeText(rmBtn, `× EXISTS (${tf.taxonomy}=${tf.term_slug})`);
        rmBtn.addEventListener("click", () => {
          const nextTerms = existingTerms.filter((_, idx) => idx !== i);
          commitQueryDescriptor({ taxonomy_terms: nextTerms, filter_by_term: nextTerms[0] ? { taxonomy: nextTerms[0].taxonomy, slug: nextTerms[0].term_slug } : null });
        });
        li.appendChild(rmBtn);
        termList.appendChild(li);
      }
      taxBox.appendChild(termList);
    }

    addTaxBtn.addEventListener("click", () => {
      const tx = txInput.value.trim() || "category";
      const tm = tmInput.value.trim();
      if (!tm) return;
      const nextTerms = [...existingTerms, { taxonomy: tx, term_slug: tm }];
      commitQueryDescriptor({
        taxonomy_terms: nextTerms,
        filter_by_term: { taxonomy: nextTerms[0].taxonomy, slug: nextTerms[0].term_slug },
      });
    });
    qlSection.appendChild(taxBox);
  }

  // Filter Predicates Builder
  const existingFilters = Array.isArray(ql.filters) ? ql.filters.slice() : [];
  const fltBox = doc.createElement("section");
  fltBox.id = `grex-ql-filters-${nid}`;
  fltBox.className = "grex-subrule-box";
  const fltHead = Heading({ props: { level: 4, text: "Filter Predicates" } }, { document: doc });
  fltBox.appendChild(fltHead.element);

  const fltFieldSel = doc.createElement("select");
  fltFieldSel.id = `ql-flt-field-${nid}`;
  fltFieldSel.setAttribute("aria-label", "Filter Field");
  for (const [fKey, fKind] of Object.entries(tableSchema.fields)) {
    const opt = doc.createElement("option");
    opt.value = fKey;
    opt.textContent = `${fKey} (${fKind})`;
    fltFieldSel.appendChild(opt);
  }
  const fltOpSel = doc.createElement("select");
  fltOpSel.id = `ql-flt-op-${nid}`;
  fltOpSel.setAttribute("aria-label", "Filter Operator");
  for (const op of QUERY_FILTER_OPERATORS) {
    const opt = doc.createElement("option");
    opt.value = op;
    opt.textContent = op;
    fltOpSel.appendChild(opt);
  }
  const fltValInput = doc.createElement("input");
  fltValInput.type = "text";
  fltValInput.id = `ql-flt-val-${nid}`;
  fltValInput.placeholder = "value (int64 or text)";
  fltValInput.setAttribute("aria-label", "Filter Value");
  const addFltBtn = doc.createElement("button");
  addFltBtn.type = "button";
  addFltBtn.id = "studio-add-ql-filter-btn";
  setSafeText(addFltBtn, "Add Filter");

  const fltControls = doc.createElement("section");
  fltControls.className = "grex-inline-controls";
  fltControls.appendChild(fltFieldSel);
  fltControls.appendChild(fltOpSel);
  fltControls.appendChild(fltValInput);
  fltControls.appendChild(addFltBtn);
  fltBox.appendChild(fltControls);

  if (existingFilters.length > 0) {
    const fltList = doc.createElement("ul");
    fltList.className = "grex-binding-chips";
    for (let i = 0; i < existingFilters.length; i += 1) {
      const flt = existingFilters[i];
      const li = doc.createElement("li");
      const rmBtn = doc.createElement("button");
      rmBtn.type = "button";
      const valTxt = flt.op === "is_null" || flt.op === "not_null" ? "" : ` ${JSON.stringify(flt.value)}`;
      setSafeText(rmBtn, `× ${flt.field} ${flt.op}${valTxt}`);
      rmBtn.addEventListener("click", () => {
        commitQueryDescriptor({ filters: existingFilters.filter((_, idx) => idx !== i) });
      });
      li.appendChild(rmBtn);
      fltList.appendChild(li);
    }
    fltBox.appendChild(fltList);
  }
  qlSection.appendChild(fltBox);

  // Sort, Limit, Offset
  const sortFieldSel = doc.createElement("select");
  for (const fKey of Object.keys(tableSchema.fields)) {
    const opt = doc.createElement("option");
    opt.value = fKey;
    opt.textContent = fKey;
    sortFieldSel.appendChild(opt);
  }
  const curSortField = ql.sort?.[0]?.field || ql.order_by || tableSchema.defaultSort;
  sortFieldSel.value = tableSchema.fields[curSortField] ? curSortField : tableSchema.defaultSort;
  appendLabeledField(qlSection, `ql-sort-field-${nid}`, "Sort Field", sortFieldSel);

  const sortDirSelect = doc.createElement("select");
  for (const [sv, sl] of [
    ["desc", "Newest / Descending (desc)"],
    ["asc", "Oldest / Ascending (asc)"],
  ]) {
    const opt = doc.createElement("option");
    opt.value = sv;
    opt.textContent = sl;
    sortDirSelect.appendChild(opt);
  }
  sortDirSelect.value = ql.sort?.[0]?.dir || ql.order_dir || "desc";
  appendLabeledField(qlSection, `ql-sort-dir-${nid}`, "Sort Order", sortDirSelect);

  const perPageInput = doc.createElement("input");
  perPageInput.type = "number";
  perPageInput.min = "1";
  perPageInput.max = "100";
  perPageInput.value = String(ql.limit ?? ql.per_page ?? 6);
  appendLabeledField(qlSection, `ql-per-page-${nid}`, "Limit (1..100)", perPageInput);

  const offsetInput = doc.createElement("input");
  offsetInput.type = "number";
  offsetInput.min = "0";
  offsetInput.max = "10000";
  offsetInput.value = String(ql.offset ?? 0);
  appendLabeledField(qlSection, `ql-offset-${nid}`, "Offset (0..10000)", offsetInput);

  function buildDescriptorFromInputs(overrides = {}) {
    const tbl = overrides.source_table || tableSelect.value || "entries";
    const sch = QUERY_TABLE_SCHEMAS[tbl] || QUERY_TABLE_SCHEMAS.entries;
    const rawLimit = Number.parseInt(perPageInput.value || "6", 10);
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(100, rawLimit) : 6;
    const rawOffset = Number.parseInt(offsetInput.value || "0", 10);
    const offset = Number.isInteger(rawOffset) && rawOffset >= 0 ? Math.min(10000, rawOffset) : 0;
    const termSlug = termInput.value.trim();
    const terms =
      overrides.taxonomy_terms !== undefined
        ? overrides.taxonomy_terms
        : existingTerms.length > 0
          ? existingTerms
          : termSlug && sch.supportsTaxonomy
            ? [{ taxonomy: "category", term_slug: termSlug }]
            : [];
    const sField = sch.fields[sortFieldSel.value] ? sortFieldSel.value : sch.defaultSort;
    const sDir = sortDirSelect.value === "asc" ? "asc" : "desc";

    return normalizeQueryDescriptor({
      source_table: tbl,
      content_type_slug: sch.supportsContentType ? ctSelect.value : "",
      taxonomy_terms: sch.supportsTaxonomy ? terms : [],
      filters: overrides.filters !== undefined ? overrides.filters : tbl === activeTable ? existingFilters : [],
      sort: [{ field: sField, dir: sDir }],
      limit,
      offset,
      statement_timeout_ms: ql.statement_timeout_ms || 2500,
      loop_depth: ql.loop_depth || 0,
    });
  }

  function commitQueryDescriptor(overrides = {}) {
    if (!qlCheck.checked && Object.keys(overrides).length === 0) {
      store.configureQueryLoop(nid, null);
      return;
    }
    const desc = buildDescriptorFromInputs(overrides);
    const firstTerm = desc.taxonomy_terms[0]
      ? { taxonomy: desc.taxonomy_terms[0].taxonomy, slug: desc.taxonomy_terms[0].term_slug }
      : null;
    store.configureQueryLoop(nid, {
      enabled: true,
      ...desc,
      content_type: desc.content_type_slug,
      filter_by_term: firstTerm,
      per_page: desc.limit,
      order_by: desc.sort[0]?.field || "published_at",
      order_dir: desc.sort[0]?.dir || "desc",
    });
  }

  const errNote = doc.createElement("p");
  errNote.className = "grex-diag-error-inline";
  errNote.hidden = true;

  addFltBtn.addEventListener("click", () => {
    errNote.hidden = true;
    try {
      const nextFilters = [
        ...existingFilters,
        { field: fltFieldSel.value, op: fltOpSel.value, value: fltValInput.value },
      ];
      qlCheck.checked = true;
      commitQueryDescriptor({ filters: nextFilters });
    } catch (err) {
      errNote.hidden = false;
      setSafeText(errNote, err instanceof Error ? err.message : String(err));
    }
  });

  qlCheck.addEventListener("change", () => commitQueryDescriptor());
  tableSelect.addEventListener("change", () => {
    qlCheck.checked = true;
    commitQueryDescriptor({ source_table: tableSelect.value, filters: [], taxonomy_terms: [] });
  });
  ctSelect.addEventListener("change", () => commitQueryDescriptor());
  termInput.addEventListener("change", () => {
    const slug = termInput.value.trim();
    commitQueryDescriptor({
      taxonomy_terms: slug ? [{ taxonomy: "category", term_slug: slug }] : [],
    });
  });
  sortFieldSel.addEventListener("change", () => commitQueryDescriptor());
  sortDirSelect.addEventListener("change", () => commitQueryDescriptor());
  perPageInput.addEventListener("change", () => commitQueryDescriptor());
  offsetInput.addEventListener("change", () => commitQueryDescriptor());

  const actionRow = doc.createElement("section");
  actionRow.className = "grex-inline-controls";

  const previewBtn = doc.createElement("button");
  previewBtn.type = "button";
  previewBtn.id = "studio-preview-query-btn";
  previewBtn.className = "grex-btn-primary";
  setSafeText(previewBtn, "Preview Query (/api/query/preview)");

  const saveLoopNameInput = doc.createElement("input");
  saveLoopNameInput.type = "text";
  saveLoopNameInput.id = `ql-save-name-${nid}`;
  saveLoopNameInput.placeholder = "Loop name (optional)";
  saveLoopNameInput.setAttribute("aria-label", "Saved Query Loop Name");

  const saveLoopBtn = doc.createElement("button");
  saveLoopBtn.type = "button";
  saveLoopBtn.id = "studio-save-query-loop-btn";
  setSafeText(saveLoopBtn, "Save Loop");

  actionRow.appendChild(previewBtn);
  actionRow.appendChild(saveLoopNameInput);
  actionRow.appendChild(saveLoopBtn);
  qlSection.appendChild(errNote);
  qlSection.appendChild(actionRow);

  const previewOut = doc.createElement("section");
  previewOut.id = "grex-query-preview-results";
  previewOut.className = "grex-query-preview-box";
  previewOut.setAttribute("aria-label", "Live Query Preview Results");

  const renderPreviewBox = (resData) => {
    clearChildren(previewOut);
    if (!resData) {
      return;
    }
    const metaText = Text(
      {
        props: {
          text: `Rows: ${resData.pagination?.total_items_str ?? resData.items?.length ?? 0} · SHA-256: ${String(resData.descriptor_sha256 || "").slice(0, 12)}…`,
        },
      },
      { document: doc }
    );
    previewOut.appendChild(metaText.element);
    if (resData.compiled_sql) {
      const sqlPre = doc.createElement("pre");
      sqlPre.className = "grex-code-pre";
      setSafeText(sqlPre, resData.compiled_sql);
      previewOut.appendChild(sqlPre);
    }
    const ul = doc.createElement("ul");
    ul.className = "grex-query-result-list";
    for (const item of resData.items || []) {
      const li = doc.createElement("li");
      const label = item.title || item.number || item.pen_name || item.slug || `Row #${item.id_str || item.id}`;
      const priceHint = item.price_formatted || item.total_formatted || item.list_price_formatted || "";
      setSafeText(li, priceHint ? `${label} — ${priceHint}` : label);
      ul.appendChild(li);
    }
    previewOut.appendChild(ul);
  };

  const existingPreview = store.queryPreviewResult ? store.queryPreviewResult.peek() : null;
  if (existingPreview) {
    renderPreviewBox(existingPreview);
  }

  previewBtn.addEventListener("click", async () => {
    errNote.hidden = true;
    try {
      const desc = buildDescriptorFromInputs();
      const res = await store.previewQuery(desc, transport);
      if (res.ok) {
        renderPreviewBox(res.data);
      } else {
        errNote.hidden = false;
        setSafeText(errNote, res.error || "Query preview failed.");
      }
    } catch (err) {
      errNote.hidden = false;
      setSafeText(errNote, err instanceof Error ? err.message : String(err));
    }
  });

  saveLoopBtn.addEventListener("click", async () => {
    errNote.hidden = true;
    try {
      const desc = buildDescriptorFromInputs();
      const name = saveLoopNameInput.value.trim() || `${desc.source_table}-loop`;
      const res = await store.saveNamedQueryLoop({ name, slug: name, descriptor: desc }, transport);
      if (!res.ok) {
        errNote.hidden = false;
        setSafeText(errNote, res.error || "Failed to save query loop.");
      }
    } catch (err) {
      errNote.hidden = false;
      setSafeText(errNote, err instanceof Error ? err.message : String(err));
    }
  });

  qlSection.appendChild(previewOut);
  return qlSection;
}

export function renderDynamicTagPicker({ doc, store, node, nid, props, previewClient, appendLabeledField }) {
  const dynSection = doc.createElement("section");
  dynSection.id = "grex-dynamic-picker";
  dynSection.className = "grex-inspector-subpanel";
  dynSection.setAttribute("aria-label", "Dynamic Data Bindings");
  dynSection.appendChild(makeHeadingWithIcon(doc, "tag", "Typed Dynamic Data Tag Picker"));

  const elType = node.element || node.type || "";
  const bindableProps =
    elType === "Image"
      ? ["src", "alt"]
      : elType === "Link"
        ? ["text", "href"]
        : ["text"];
  const propSelect = doc.createElement("select");
  for (const bpName of bindableProps) {
    const opt = doc.createElement("option");
    opt.value = bpName;
    opt.textContent = bpName;
    propSelect.appendChild(opt);
  }
  appendLabeledField(dynSection, `dyn-prop-${nid}`, "Target Property", propSelect);

  const tokenSelect = doc.createElement("select");
  for (const tagMeta of TYPED_DYNAMIC_TAGS) {
    const opt = doc.createElement("option");
    opt.value = tagMeta.path;
    opt.textContent = `${tagMeta.label} (${tagMeta.kind})`;
    tokenSelect.appendChild(opt);
  }
  for (const legacy of [
    ["entry.full_path", "entry.full_path"],
    ["entry.author_name", "entry.author_name"],
    ["entry.custom_fields.price", "entry.custom_fields.price"],
    ["term.name", "term.name"],
    ["site.tagline", "site.tagline"],
  ]) {
    const opt = doc.createElement("option");
    opt.value = legacy[0];
    opt.textContent = legacy[1];
    tokenSelect.appendChild(opt);
  }
  appendLabeledField(dynSection, `dyn-token-${nid}`, "Dynamic Field Source", tokenSelect);

  const fmtSelect = doc.createElement("select");
  for (const [fVal, fLabel] of [
    ["none", "Raw / Exact Wire String"],
    ["currency_usd", "Exact int64 -> USD ($X.XX)"],
    ["int64", "Exact int64 Integer Grouping"],
    ["date_iso", "ISO Date (YYYY-MM-DD)"],
    ["truncate", "Truncate Text (120 chars)"],
  ]) {
    const opt = doc.createElement("option");
    opt.value = fVal;
    opt.textContent = fLabel;
    fmtSelect.appendChild(opt);
  }
  const syncDefaultFmt = () => {
    const found = TYPED_DYNAMIC_TAGS.find((t) => t.path === tokenSelect.value);
    fmtSelect.value = found?.defaultFormatter || "none";
  };
  syncDefaultFmt();
  tokenSelect.addEventListener("change", syncDefaultFmt);
  appendLabeledField(dynSection, `dyn-formatter-${nid}`, "Exact Formatter", fmtSelect);

  // Clickable quick-insert tag chips preserving existing textContent
  const quickList = doc.createElement("ul");
  quickList.className = "grex-tag-chips";
  quickList.setAttribute("aria-label", "Quick Dynamic Tags");
  for (const quickPath of ["entry.title", "product.price_cents", "entry.slug", "media.url"]) {
    const meta = TYPED_DYNAMIC_TAGS.find((t) => t.path === quickPath);
    const li = doc.createElement("li");
    const chipBtn = doc.createElement("button");
    chipBtn.type = "button";
    chipBtn.className = "grex-tag-chip";
    chipBtn.setAttribute("data-dynamic-tag", quickPath);
    setSafeText(chipBtn, meta ? meta.label : `{${quickPath}}`);
    chipBtn.addEventListener("click", () => {
      tokenSelect.value = quickPath;
      syncDefaultFmt();
      const targetProp = quickPath === "media.url" && elType === "Image" ? "src" : propSelect.value;
      const tagStr = buildDynamicTagString(quickPath, meta?.defaultFormatter || "none");
      const currentVal = String(props[targetProp] ?? "");
      const nextVal = targetProp === "src" || targetProp === "href"
        ? tagStr
        : insertTagIntoTextValue(currentVal, tagStr);
      store.bindDynamicField(nid, targetProp, nextVal);
      if (targetProp === "text" && previewClient) {
        previewClient.patchText(nid, nextVal);
      }
    });
    li.appendChild(chipBtn);
    quickList.appendChild(li);
  }
  dynSection.appendChild(quickList);

  const btnRow = doc.createElement("section");
  btnRow.className = "grex-inline-controls";

  const insertBtn = doc.createElement("button");
  insertBtn.type = "button";
  insertBtn.id = "studio-insert-dynamic-tag-btn";
  setSafeText(insertBtn, "Insert Tag (Preserve Text)");
  insertBtn.addEventListener("click", () => {
    const targetProp = propSelect.value;
    const tagStr = buildDynamicTagString(tokenSelect.value, fmtSelect.value);
    const currentVal = String(props[targetProp] ?? "");
    const nextVal = targetProp === "src" || targetProp === "href"
      ? tagStr
      : insertTagIntoTextValue(currentVal, tagStr);
    store.bindDynamicField(nid, targetProp, nextVal);
    if (targetProp === "text" && previewClient) {
      previewClient.patchText(nid, nextVal);
    }
  });

  const bindBtn = doc.createElement("button");
  bindBtn.type = "button";
  bindBtn.id = "studio-bind-dynamic-btn";
  setSafeText(bindBtn, "Bind Field");
  bindBtn.addEventListener("click", () => {
    const fmt = fmtSelect.value;
    const expr = fmt && fmt !== "none"
      ? `{{ ${tokenSelect.value} | ${fmt} }}`
      : `{{ ${tokenSelect.value} }}`;
    store.bindDynamicField(nid, propSelect.value, expr);
  });

  btnRow.appendChild(insertBtn);
  btnRow.appendChild(bindBtn);
  dynSection.appendChild(btnRow);

  const livePreviewBadge = doc.createElement("p");
  livePreviewBadge.id = "grex-dynamic-live-preview";
  livePreviewBadge.className = "grex-muted-note";
  const sampleCtx = {
    ...(store.previewContext ? store.previewContext.peek() : {}),
    product: { price_cents: "1995", price_formatted: "$19.95", stock_qty: "42" },
    book: { list_price_cents: "2499", isbn_13: "9780123456789" },
    author: { pen_name: "Urbanspress Editorial" },
    mediaItem: { url: "/static/theme/preview-hero.svg", alt: "Grex showcase" },
  };
  const activeExpr = String(props.text || props.href || props.src || "");
  if (activeExpr) {
    setSafeText(livePreviewBadge, `Resolved preview: ${resolveDynamicExpression(activeExpr, sampleCtx)}`);
  } else {
    setSafeText(livePreviewBadge, `Sample int64 currency: ${formatDynamicValue("1995", "currency_usd")}`);
  }
  dynSection.appendChild(livePreviewBadge);

  const bindings = node.bindings || {};
  const boundKeys = Object.keys(bindings);
  if (boundKeys.length > 0) {
    const chipList = doc.createElement("ul");
    chipList.className = "grex-binding-chips";
    for (const bk of boundKeys) {
      const li = doc.createElement("li");
      const clearB = doc.createElement("button");
      clearB.type = "button";
      setSafeText(clearB, `Unbind ${bk}: ${bindings[bk]}`);
      clearB.addEventListener("click", () => {
        store.bindDynamicField(nid, bk, "");
      });
      li.appendChild(clearB);
      chipList.appendChild(li);
    }
    dynSection.appendChild(chipList);
  }

  return dynSection;
}

export function renderVisibilityRuleEditor({ doc, store, node, nid, transport, appendLabeledField }) {
  const visSection = doc.createElement("section");
  visSection.id = "grex-visibility-panel";
  visSection.className = "grex-inspector-subpanel";
  visSection.setAttribute("aria-label", "Conditional Visibility Rules");
  visSection.appendChild(makeHeadingWithIcon(doc, "eye", "Server-Evaluated Visibility"));

  const currentRules = node.visibility_rules || { mode: "all", rules: [] };
  const modeSelect = doc.createElement("select");
  for (const [mVal, mLbl] of [
    ["all", "Match ALL rules (AND)"],
    ["any", "Match ANY rule (OR)"],
  ]) {
    const opt = doc.createElement("option");
    opt.value = mVal;
    opt.textContent = mLbl;
    modeSelect.appendChild(opt);
  }
  modeSelect.value = currentRules.mode === "any" ? "any" : "all";
  modeSelect.addEventListener("change", () => {
    const rulesList = Array.isArray(currentRules.rules) ? currentRules.rules : [];
    if (rulesList.length > 0) {
      store.configureVisibilityRules(nid, { mode: modeSelect.value, rules: rulesList });
    }
  });
  appendLabeledField(visSection, `vis-mode-${nid}`, "Rule Combinator", modeSelect);

  const subjSelect = doc.createElement("select");
  for (const s of VISIBILITY_SUBJECT_SPECS) {
    const opt = doc.createElement("option");
    opt.value = s.id;
    opt.textContent = s.label;
    subjSelect.appendChild(opt);
  }
  appendLabeledField(visSection, `vis-subject-${nid}`, "Condition Subject", subjSelect);

  const opSelect = doc.createElement("select");
  for (const op of VISIBILITY_OPERATORS) {
    const opt = doc.createElement("option");
    opt.value = op;
    opt.textContent = op;
    opSelect.appendChild(opt);
  }
  appendLabeledField(visSection, `vis-op-${nid}`, "Operator", opSelect);

  const valInput = doc.createElement("input");
  valInput.type = "text";
  valInput.placeholder = "true / admin / 10";
  appendLabeledField(visSection, `vis-val-${nid}`, "Target Value", valInput);

  const errNote = doc.createElement("p");
  errNote.className = "grex-diag-error-inline";
  errNote.hidden = true;

  const btnRow = doc.createElement("section");
  btnRow.className = "grex-inline-controls";

  const addRuleBtn = doc.createElement("button");
  addRuleBtn.type = "button";
  addRuleBtn.id = "studio-add-vis-rule-btn";
  setSafeText(addRuleBtn, "Add Rule");
  addRuleBtn.addEventListener("click", () => {
    errNote.hidden = true;
    try {
      const nextList = [
        ...(Array.isArray(currentRules.rules) ? currentRules.rules : []),
        { subject: subjSelect.value, op: opSelect.value, value: valInput.value },
      ];
      const normalized = normalizeVisibilityRules({ mode: modeSelect.value, rules: nextList });
      store.configureVisibilityRules(nid, normalized);
    } catch (err) {
      errNote.hidden = false;
      setSafeText(errNote, err instanceof Error ? err.message : String(err));
    }
  });

  const testBtn = doc.createElement("button");
  testBtn.type = "button";
  testBtn.id = "studio-test-visibility-btn";
  setSafeText(testBtn, "Evaluate on Server");

  btnRow.appendChild(addRuleBtn);
  btnRow.appendChild(testBtn);
  visSection.appendChild(errNote);
  visSection.appendChild(btnRow);

  if (Array.isArray(currentRules.rules) && currentRules.rules.length > 0) {
    const ul = doc.createElement("ul");
    ul.className = "grex-binding-chips";
    for (let i = 0; i < currentRules.rules.length; i += 1) {
      const r = currentRules.rules[i];
      const li = doc.createElement("li");
      const rmBtn = doc.createElement("button");
      rmBtn.type = "button";
      setSafeText(rmBtn, `× ${r.subject} ${r.op} ${r.value === null ? "" : String(r.value)}`);
      rmBtn.addEventListener("click", () => {
        const rest = currentRules.rules.filter((_, idx) => idx !== i);
        store.configureVisibilityRules(nid, rest.length > 0 ? { mode: modeSelect.value, rules: rest } : null);
      });
      li.appendChild(rmBtn);
      ul.appendChild(li);
    }
    visSection.appendChild(ul);
  }

  const sim = store.visibilitySimulation ? store.visibilitySimulation.get() : {};
  const srvMap = store.serverVisibilityMap ? store.serverVisibilityMap.get() : {};
  const curVisible = nid in srvMap ? srvMap[nid] : evaluateVisibilityRulesLocal(node.visibility_rules, sim);

  const evalBadge = doc.createElement("p");
  evalBadge.id = "grex-vis-eval-badge";
  evalBadge.className = curVisible ? "grex-status-visible" : "grex-status-hidden";
  setSafeText(
    evalBadge,
    curVisible
      ? "Visibility Status: Visible in HTML DOM"
      : "Visibility Status: Hidden (omitted from HTML DOM)"
  );
  visSection.appendChild(evalBadge);

  testBtn.addEventListener("click", async () => {
    errNote.hidden = true;
    const res = await store.evaluateNodeVisibility(node, transport);
    if (!res.ok) {
      errNote.hidden = false;
      setSafeText(errNote, res.error || "Server visibility evaluation failed.");
    }
  });

  return visSection;
}

export function renderComponentInspector({
  doc,
  store,
  node,
  nid,
  elType,
  transport,
  appendLabeledField,
  onEditMaster,
}) {
  const cmpSection = doc.createElement("section");
  cmpSection.id = "grex-component-inspector";
  cmpSection.className = "grex-inspector-subpanel";
  cmpSection.setAttribute("aria-label", "Global Synced Component Controls");
  cmpSection.appendChild(makeHeadingWithIcon(doc, "component", "Global Synced <grab-component>"));

  const errNote = doc.createElement("p");
  errNote.className = "grex-diag-error-inline";
  errNote.hidden = true;

  if (elType === "SyncedComponent" || elType === "GlobalComponent") {
    const props = node.props || {};
    const slug = String(props.slug || props.name || "component");
    const comps = store.globalComponents ? store.globalComponents.get() : [];
    const master = comps.find((c) => (props.component_id && c.id === props.component_id) || c.slug === slug);

    const metaMsg = Text(
      {
        props: {
          text: master
            ? `<grab-component name="${master.slug}"> · v${master.version} · sha256:${String(master.content_sha256 || "").slice(0, 8)}… (${master.usages_count ?? 0} usages)`
            : `<grab-component name="${slug}">`,
        },
      },
      { document: doc }
    );
    cmpSection.appendChild(metaMsg.element);

    if (master && master.prop_schema && Object.keys(master.prop_schema).length > 0) {
      const overrides = props.overrides || {};
      for (const [pKey, pDef] of Object.entries(master.prop_schema)) {
        const inp = doc.createElement("input");
        inp.type = "text";
        inp.value = String(overrides[pKey] ?? pDef.default ?? "");
        inp.addEventListener("change", (ev) => {
          store.updateComponentOverrides(nid, { ...overrides, [pKey]: ev.target.value }, master.prop_schema);
        });
        appendLabeledField(cmpSection, `cmp-ov-${nid}-${pKey}`, `Override: ${pKey} (${pDef.type || "text"})`, inp);
      }
    }

    const btnRow = doc.createElement("section");
    btnRow.className = "grex-inline-controls";

    const editMasterBtn = doc.createElement("button");
    editMasterBtn.type = "button";
    editMasterBtn.id = "studio-edit-master-component-btn";
    editMasterBtn.className = "grex-btn-primary";
    setSafeText(editMasterBtn, "Edit Master Component");
    editMasterBtn.addEventListener("click", () => {
      if (onEditMaster) {
        onEditMaster(master?.id || props.component_id || slug);
      }
    });

    const detachBtn = doc.createElement("button");
    detachBtn.type = "button";
    detachBtn.id = "studio-detach-component-btn";
    setSafeText(detachBtn, "Detach Instance");
    detachBtn.addEventListener("click", async () => {
      errNote.hidden = true;
      const res = await store.detachComponent(nid, transport);
      if (!res.ok) {
        errNote.hidden = false;
        setSafeText(errNote, res.error || "Failed to detach instance.");
      }
    });

    btnRow.appendChild(editMasterBtn);
    btnRow.appendChild(detachBtn);
    cmpSection.appendChild(errNote);
    cmpSection.appendChild(btnRow);
    return cmpSection;
  }

  // Non-component node -> Save as Global Synced Component
  const root = store.activeSlotTree.peek();
  if (root && root.id === nid) {
    const rootNote = Text(
      { props: { text: "Select a child block inside the slot to save as a Global Synced <grab-component>." } },
      { document: doc }
    );
    cmpSection.appendChild(rootNote.element);
    return cmpSection;
  }

  const nameInput = doc.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = "e.g. Pricing Card";
  nameInput.value = `${elType} Component`;
  appendLabeledField(cmpSection, `cmp-save-name-${nid}`, "Component Name", nameInput);

  const slugInput = doc.createElement("input");
  slugInput.type = "text";
  slugInput.placeholder = "pricing-card";
  slugInput.value = `${elType.toLowerCase()}-card`;
  appendLabeledField(cmpSection, `cmp-save-slug-${nid}`, "Component Slug", slugInput);

  const catSelect = doc.createElement("select");
  for (const cat of COMPONENT_CATEGORIES) {
    const opt = doc.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    catSelect.appendChild(opt);
  }
  catSelect.value = elType === "Card" ? "card" : "custom";
  appendLabeledField(cmpSection, `cmp-save-cat-${nid}`, "Category", catSelect);

  const saveBtn = doc.createElement("button");
  saveBtn.type = "button";
  saveBtn.id = "studio-save-component-btn";
  saveBtn.className = "grex-btn-primary";
  setSafeText(saveBtn, "Save as Global Synced Component");
  saveBtn.addEventListener("click", async () => {
    errNote.hidden = true;
    try {
      const cleanSlug = normalizeComponentSlug(slugInput.value || nameInput.value);
      const res = await store.saveNodeAsComponent(
        nid,
        {
          name: nameInput.value.trim() || cleanSlug,
          slug: cleanSlug,
          category: catSelect.value,
        },
        transport
      );
      if (!res.ok) {
        errNote.hidden = false;
        setSafeText(errNote, res.error || "Failed to save component.");
      }
    } catch (err) {
      errNote.hidden = false;
      setSafeText(errNote, err instanceof Error ? err.message : String(err));
    }
  });

  cmpSection.appendChild(errNote);
  cmpSection.appendChild(saveBtn);
  return cmpSection;
}

export function renderComponentsStudioPanel({
  doc,
  store,
  transport,
  container,
  selectedComponentIdSignal,
  revisionsSignal,
  feedbackSignal,
  appendLabeledField,
}) {
  clearChildren(container);
  const head = Heading({ props: { level: 2, text: "Global Synced Components" } }, { document: doc });
  container.appendChild(head.element);

  const topRow = doc.createElement("section");
  topRow.className = "grex-inline-controls";
  const refreshBtn = doc.createElement("button");
  refreshBtn.type = "button";
  refreshBtn.id = "studio-refresh-components-btn";
  setSafeText(refreshBtn, "Refresh Components");
  refreshBtn.addEventListener("click", () => {
    void store.loadComponents(transport);
  });
  topRow.appendChild(refreshBtn);
  container.appendChild(topRow);

  const feedback = feedbackSignal.get();
  if (feedback) {
    const banner = doc.createElement("section");
    banner.id = feedback.code === "component_in_use" ? "grex-component-conflict-banner" : "grex-component-feedback";
    banner.className = feedback.isError ? "grex-error-banner" : "grex-success-banner";
    const msgEl = Text({ props: { text: feedback.message } }, { document: doc });
    banner.appendChild(msgEl.element);
    if (Array.isArray(feedback.usages) && feedback.usages.length > 0) {
      const ul = doc.createElement("ul");
      ul.className = "grex-diag-list";
      for (const u of feedback.usages) {
        const li = doc.createElement("li");
        setSafeText(li, `In use: ${u.scope_type}:${u.scope_key} (node #${u.node_id})`);
        ul.appendChild(li);
      }
      banner.appendChild(ul);
    }
    container.appendChild(banner);
  }

  const comps = store.globalComponents ? store.globalComponents.get() : [];
  if (comps.length === 0) {
    const emptyMsg = Text(
      { props: { text: "No Global Synced Components yet. Select any element and click 'Save as Global Synced Component'." } },
      { document: doc }
    );
    container.appendChild(emptyMsg.element);
    return;
  }

  const selId = selectedComponentIdSignal.get();
  const listEl = doc.createElement("ul");
  listEl.id = "grex-components-list";
  listEl.className = "grex-revisions-timeline";

  for (const cmp of comps) {
    const li = doc.createElement("li");
    li.className = selId === cmp.id ? "grex-component-card is-selected" : "grex-component-card";
    li.setAttribute("data-component-id", cmp.id);
    li.setAttribute("data-component-slug", cmp.slug);

    const selectBtn = doc.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "grex-revision-select";
    setSafeText(
      selectBtn,
      `<grab-component name="${cmp.slug}"> · ${cmp.name} (v${cmp.version}, ${cmp.usages_count ?? 0} usages)`
    );
    selectBtn.addEventListener("click", async () => {
      selectedComponentIdSignal.set(cmp.id);
      if (transport && typeof transport.listComponentRevisions === "function") {
        const r = await transport.listComponentRevisions(cmp.id);
        if (r && r.ok) {
          revisionsSignal.set(r.data?.revisions || []);
        }
      }
    });

    const shaSpan = doc.createElement("span");
    shaSpan.className = "grex-badge-sha";
    setSafeText(shaSpan, `sha256:${String(cmp.content_sha256 || "").slice(0, 12)}…`);

    li.appendChild(selectBtn);
    li.appendChild(shaSpan);
    listEl.appendChild(li);
  }
  container.appendChild(listEl);

  const selectedComp = comps.find((c) => c.id === selId || c.slug === selId) || comps[0];
  if (!selectedComp) {
    return;
  }

  const editor = doc.createElement("section");
  editor.id = "grex-component-master-editor";
  editor.className = "grex-inspector-subpanel";
  editor.appendChild(makeHeadingWithIcon(doc, "component", `Master: <grab-component name="${selectedComp.slug}">`));

  const editName = doc.createElement("input");
  editName.type = "text";
  editName.value = selectedComp.name || "";
  appendLabeledField(editor, "cmp-edit-name", "Master Name", editName);

  const editCat = doc.createElement("select");
  for (const cat of COMPONENT_CATEGORIES) {
    const opt = doc.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    editCat.appendChild(opt);
  }
  editCat.value = selectedComp.category || "custom";
  appendLabeledField(editor, "cmp-edit-category", "Category", editCat);

  const editNote = doc.createElement("input");
  editNote.type = "text";
  editNote.placeholder = "Describe master update";
  editNote.value = "Updated master component";
  appendLabeledField(editor, "cmp-edit-note", "Revision Note", editNote);

  const editTree = doc.createElement("textarea");
  editTree.rows = 4;
  editTree.value = JSON.stringify(selectedComp.tree || {}, null, 2);
  appendLabeledField(editor, "cmp-edit-tree-json", "Component Tree JSON", editTree);

  const actRow = doc.createElement("section");
  actRow.className = "grex-inline-controls";

  const saveMasterBtn = doc.createElement("button");
  saveMasterBtn.type = "button";
  saveMasterBtn.id = "studio-update-master-component-btn";
  saveMasterBtn.className = "grex-btn-primary";
  setSafeText(saveMasterBtn, "Save Master & Propagate");
  saveMasterBtn.addEventListener("click", async () => {
    try {
      const parsedTree = JSON.parse(editTree.value);
      const res = await store.updateMasterComponent(
        selectedComp.id,
        {
          name: editName.value.trim(),
          category: editCat.value,
          tree: parsedTree,
          change_note: editNote.value.trim() || "Updated master component",
        },
        transport
      );
      if (res.ok) {
        feedbackSignal.set({
          isError: false,
          message: `Updated ${selectedComp.slug} to v${res.component?.version} (propagated to ${res.propagated_usages_count ?? 0} usages).`,
        });
        if (transport && typeof transport.listComponentRevisions === "function") {
          const r = await transport.listComponentRevisions(selectedComp.id);
          if (r && r.ok) revisionsSignal.set(r.data?.revisions || []);
        }
      } else {
        feedbackSignal.set({ isError: true, message: res.error || "Master update failed." });
      }
    } catch (err) {
      feedbackSignal.set({ isError: true, message: err instanceof Error ? err.message : String(err) });
    }
  });

  const deleteBtn = doc.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.id = "studio-delete-component-btn";
  deleteBtn.className = "is-danger";
  setSafeText(deleteBtn, "Delete Component");
  deleteBtn.addEventListener("click", async () => {
    const res = await store.deleteMasterComponent(selectedComp.id, transport);
    if (!res.ok) {
      feedbackSignal.set({
        isError: true,
        code: res.error,
        message: res.message || res.error || "Cannot delete component.",
        usages: res.usages || [],
      });
    } else {
      feedbackSignal.set({ isError: false, message: `Deleted component "${selectedComp.slug}".` });
      selectedComponentIdSignal.set(null);
      revisionsSignal.set([]);
    }
  });

  actRow.appendChild(saveMasterBtn);
  actRow.appendChild(deleteBtn);
  editor.appendChild(actRow);

  // SHA-256 Revision History & 1-Click Rollback
  const revHead = Heading({ props: { level: 4, text: "SHA-256 Revision Rollback" } }, { document: doc });
  editor.appendChild(revHead.element);

  const loadRevBtn = doc.createElement("button");
  loadRevBtn.type = "button";
  loadRevBtn.id = "studio-load-comp-revisions-btn";
  setSafeText(loadRevBtn, "Load Component Revisions");
  loadRevBtn.addEventListener("click", async () => {
    if (transport && typeof transport.listComponentRevisions === "function") {
      const r = await transport.listComponentRevisions(selectedComp.id);
      if (r && r.ok) {
        revisionsSignal.set(r.data?.revisions || []);
      }
    }
  });
  editor.appendChild(loadRevBtn);

  const revs = revisionsSignal.get();
  if (Array.isArray(revs) && revs.length > 0) {
    const revUl = doc.createElement("ul");
    revUl.id = "grex-component-revisions-list";
    revUl.className = "grex-revisions-timeline";
    for (const rv of revs) {
      const rli = doc.createElement("li");
      rli.className = "grex-revision-row";
      const rTxt = Text(
        {
          props: {
            text: `v${rv.version} · ${rv.change_note || "Snapshot"} · sha256:${String(rv.content_sha256 || "").slice(0, 12)}…`,
          },
        },
        { document: doc }
      );
      const rbBtn = doc.createElement("button");
      rbBtn.type = "button";
      rbBtn.className = "grex-cmp-rollback-btn";
      rbBtn.setAttribute("data-rollback-version", String(rv.version));
      rbBtn.setAttribute("data-rollback-sha256", String(rv.content_sha256 || ""));
      rbBtn.appendChild(createGrexIcon("rollback", { doc, className: "grex-inline-icon" }));
      rbBtn.appendChild(doc.createTextNode(` Rollback to v${rv.version}`));
      rbBtn.addEventListener("click", async () => {
        const res = await store.rollbackMasterComponent(
          selectedComp.id,
          { target_version: rv.version, target_sha256: rv.content_sha256 },
          transport
        );
        if (res.ok) {
          feedbackSignal.set({
            isError: false,
            message: `Rolled back ${selectedComp.slug} to v${rv.version} (new forward v${res.component?.version}).`,
          });
          if (transport && typeof transport.listComponentRevisions === "function") {
            const r = await transport.listComponentRevisions(selectedComp.id);
            if (r && r.ok) revisionsSignal.set(r.data?.revisions || []);
          }
        } else {
          feedbackSignal.set({ isError: true, message: res.error || "Rollback failed." });
        }
      });
      rli.appendChild(rTxt.element);
      rli.appendChild(rbBtn);
      revUl.appendChild(rli);
    }
    editor.appendChild(revUl);
  }

  container.appendChild(editor);
}
