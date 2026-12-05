/**
 * What this file does: Implements Milestone 2B declarative Query Loop descriptors, exact base-10 int64 dynamic data tag formatters, server-aligned conditional visibility evaluators, and Global Synced <grab-component> helpers for Grex Theme Builder.
 * What happens if deleted: Visual Query Loop table/filter schemas, exact int64 currency/integer tag formatters, conditional visibility rules, and <grab-component> workflows fail to load.
 */

import { GrexSecurityError, isSafeUrl } from "./grex.js";

export const ALLOWED_QUERY_TABLES = Object.freeze([
  "entries",
  "products",
  "orders",
  "authors",
  "series",
  "books",
  "chapters",
]);

export const QUERY_FILTER_OPERATORS = Object.freeze([
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "in",
  "contains",
  "is_null",
  "not_null",
]);

export const QUERY_TABLE_SCHEMAS = Object.freeze({
  entries: Object.freeze({
    label: "Entries (entries)",
    supportsContentType: true,
    supportsTaxonomy: true,
    defaultSort: "published_at",
    fields: Object.freeze({
      id: "int64",
      content_type_id: "int64",
      content_type_slug: "text",
      slug: "text",
      full_path: "text",
      title: "text",
      status: "text",
      author_id: "int64",
      published_at: "text",
      created_at: "text",
      updated_at: "text",
    }),
  }),
  products: Object.freeze({
    label: "Products (products)",
    supportsContentType: true,
    supportsTaxonomy: true,
    defaultSort: "id",
    fields: Object.freeze({
      id: "int64",
      entry_id: "int64",
      sku: "text",
      kind: "text",
      price_cents: "int64",
      compare_at_cents: "int64",
      currency: "text",
      stock_qty: "int64",
      weight_g: "int64",
      tax_class: "text",
      active: "int64",
      status: "text",
      title: "text",
      slug: "text",
      created_at: "text",
      updated_at: "text",
    }),
  }),
  orders: Object.freeze({
    label: "Orders (orders)",
    supportsContentType: false,
    supportsTaxonomy: false,
    defaultSort: "id",
    fields: Object.freeze({
      id: "int64",
      number: "text",
      customer_id: "int64",
      user_id: "int64",
      status: "text",
      subtotal_cents: "int64",
      total_cents: "int64",
      currency: "text",
      needs_review: "int64",
      created_at: "text",
    }),
  }),
  authors: Object.freeze({
    label: "Authors (authors)",
    supportsContentType: true,
    supportsTaxonomy: true,
    defaultSort: "id",
    fields: Object.freeze({
      id: "int64",
      entry_id: "int64",
      pen_name: "text",
      active: "int64",
      status: "text",
      slug: "text",
      created_at: "text",
    }),
  }),
  series: Object.freeze({
    label: "Series (series)",
    supportsContentType: true,
    supportsTaxonomy: true,
    defaultSort: "id",
    fields: Object.freeze({
      id: "int64",
      author_id: "int64",
      genre_slug: "text",
      total_planned_books: "int64",
      active: "int64",
      status: "text",
      title: "text",
      created_at: "text",
    }),
  }),
  books: Object.freeze({
    label: "Books (books)",
    supportsContentType: true,
    supportsTaxonomy: true,
    defaultSort: "id",
    fields: Object.freeze({
      id: "int64",
      author_id: "int64",
      series_id: "int64",
      series_position: "int64",
      isbn_13: "text",
      edition_format: "text",
      page_count: "int64",
      word_count: "int64",
      genre_slug: "text",
      list_price_cents: "int64",
      royalty_rate_bp: "int64",
      active: "int64",
      status: "text",
      title: "text",
      created_at: "text",
    }),
  }),
  chapters: Object.freeze({
    label: "Chapters (chapters)",
    supportsContentType: true,
    supportsTaxonomy: true,
    defaultSort: "chapter_number",
    fields: Object.freeze({
      id: "int64",
      book_id: "int64",
      chapter_number: "int64",
      sort_order: "int64",
      is_sample: "int64",
      word_count: "int64",
      reading_minutes: "int64",
      readability_score: "int64",
      status: "text",
      title: "text",
    }),
  }),
});

export const TYPED_DYNAMIC_TAGS = Object.freeze([
  { path: "entry.title", label: "{entry.title}", kind: "text", defaultFormatter: "none", props: ["text", "label", "title", "alt"] },
  { path: "entry.slug", label: "{entry.slug}", kind: "text", defaultFormatter: "none", props: ["text", "label", "href"] },
  { path: "entry.full_path", label: "{entry.full_path}", kind: "url", defaultFormatter: "none", props: ["href", "text"] },
  { path: "entry.published_at", label: "{entry.published_at}", kind: "date_iso", defaultFormatter: "date_iso", props: ["text", "label"] },
  { path: "entry.excerpt", label: "{entry.excerpt}", kind: "text", defaultFormatter: "none", props: ["text"] },
  { path: "product.price_cents", label: "{product.price_cents}", kind: "int64_cents", defaultFormatter: "currency_usd", props: ["text", "label"] },
  { path: "product.price_formatted", label: "{product.price_formatted}", kind: "text", defaultFormatter: "none", props: ["text", "label"] },
  { path: "product.stock_qty", label: "{product.stock_qty}", kind: "int64", defaultFormatter: "int64", props: ["text", "label"] },
  { path: "book.list_price_cents", label: "{book.list_price_cents}", kind: "int64_cents", defaultFormatter: "currency_usd", props: ["text", "label"] },
  { path: "book.isbn_13", label: "{book.isbn_13}", kind: "text", defaultFormatter: "none", props: ["text", "label"] },
  { path: "author.pen_name", label: "{author.pen_name}", kind: "text", defaultFormatter: "none", props: ["text", "label"] },
  { path: "media.url", label: "{media.url}", kind: "url", defaultFormatter: "none", props: ["src", "href"] },
  { path: "media.alt", label: "{media.alt}", kind: "text", defaultFormatter: "none", props: ["alt", "text"] },
  { path: "site.title", label: "{site.title}", kind: "text", defaultFormatter: "none", props: ["text", "label"] },
  { path: "query.total_count", label: "{query.total_count}", kind: "int64", defaultFormatter: "int64", props: ["text", "label"] },
]);

export const VISIBILITY_SUBJECT_SPECS = Object.freeze([
  { id: "auth.is_authenticated", label: "Auth: Is Authenticated", kind: "bool" },
  { id: "user.role", label: "User: Role", kind: "text" },
  { id: "user.id", label: "User: ID (int64)", kind: "int64" },
  { id: "route.slug", label: "Route: Slug", kind: "text" },
  { id: "route.type", label: "Route: Type", kind: "text" },
  { id: "route.path", label: "Route: Path", kind: "text" },
  { id: "query.count", label: "Query: Result Count (int64)", kind: "int64" },
  { id: "time.utc_ms", label: "Time: UTC ms (int64)", kind: "int64" },
  { id: "entry.status", label: "Entry: Status", kind: "text" },
  { id: "entry.slug", label: "Entry: Slug", kind: "text" },
  { id: "entry.content_type", label: "Entry: Content Type", kind: "text" },
  { id: "entry.author_id", label: "Entry: Author ID (int64)", kind: "int64" },
  { id: "entry.price_cents", label: "Entry: Price Cents (int64)", kind: "int64" },
  { id: "entry.stock_qty", label: "Entry: Stock Qty (int64)", kind: "int64" },
]);

export const VISIBILITY_OPERATORS = Object.freeze([
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "contains",
  "in",
  "not_in",
  "exists",
  "not_exists",
]);

export const COMPONENT_CATEGORIES = Object.freeze([
  "header",
  "footer",
  "hero",
  "card",
  "cta",
  "pricing",
  "navigation",
  "custom",
]);

const INT64_MIN = -9223372036854775808n;
const INT64_MAX = 9223372036854775807n;

/**
 * Parse a strict base-10 signed 64-bit integer without any IEEE-754 floating-point coercion.
 * Rejects decimals, exponential notation, NaN, and values outside int64 bounds.
 *
 * @param {unknown} raw
 * @param {string} [fieldName]
 * @returns {bigint}
 */
export function parseStrictInt64BigInt(raw, fieldName = "value") {
  if (raw === null || raw === undefined) {
    throw new GrexSecurityError(`${fieldName} requires an exact base-10 int64 value.`);
  }
  if (typeof raw === "bigint") {
    if (raw < INT64_MIN || raw > INT64_MAX) {
      throw new GrexSecurityError(`${fieldName} exceeds signed int64 bounds.`);
    }
    return raw;
  }
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || !Number.isSafeInteger(raw)) {
      throw new GrexSecurityError(`${fieldName} must be an exact base-10 int64 string for large or fractional values.`);
    }
    return BigInt(raw);
  }
  const s = String(raw).trim();
  if (!/^-?\d+$/.test(s)) {
    throw new GrexSecurityError(`${fieldName} forbids floating-point, exponential, or non-integer values: "${s}".`);
  }
  const bi = BigInt(s);
  if (bi < INT64_MIN || bi > INT64_MAX) {
    throw new GrexSecurityError(`${fieldName} exceeds signed int64 bounds.`);
  }
  return bi;
}

/**
 * Format exact minor-unit int64 cents as USD currency (`"1995"` -> `"$19.95"`, `"9007199254740993"` -> `"$90,071,992,547,409.93"`).
 * Zero IEEE-754 float or `Number()` math.
 *
 * @param {string | number | bigint} rawCents
 * @param {{ symbol?: string, groupSeparator?: string }} [options]
 * @returns {string}
 */
export function formatInt64CentsUsd(rawCents, options = {}) {
  const symbol = options.symbol ?? "$";
  const sep = options.groupSeparator ?? ",";
  const bi = parseStrictInt64BigInt(rawCents, "price_cents");
  const neg = bi < 0n;
  const abs = neg ? -bi : bi;
  const whole = abs / 100n;
  const frac = abs % 100n;
  let wholeStr = whole.toString(10);
  if (sep) {
    wholeStr = wholeStr.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  }
  const fracStr = frac.toString(10).padStart(2, "0");
  return `${neg ? "-" : ""}${symbol}${wholeStr}.${fracStr}`;
}

/**
 * Format an exact int64 integer using base-10 string / BigInt grouping.
 *
 * @param {string | number | bigint} rawInt
 * @param {{ groupSeparator?: string }} [options]
 * @returns {string}
 */
export function formatInt64Integer(rawInt, options = {}) {
  const sep = options.groupSeparator ?? ",";
  const bi = parseStrictInt64BigInt(rawInt, "int64");
  const neg = bi < 0n;
  const absStr = (neg ? -bi : bi).toString(10);
  const grouped = sep ? absStr.replace(/\B(?=(\d{3})+(?!\d))/g, sep) : absStr;
  return `${neg ? "-" : ""}${grouped}`;
}

/**
 * Format an ISO-8601 date/time string cleanly without float coercion.
 * @param {unknown} raw
 * @returns {string}
 */
export function formatDateIso(raw) {
  const s = String(raw ?? "").trim();
  if (!s) {
    return "";
  }
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return match ? match[1] : s;
}

/**
 * Format a dynamic tag value with an allowlisted formatter (`currency_usd`, `int64`, `date_iso`, `truncate`, `fallback`).
 *
 * @param {unknown} rawVal
 * @param {string} [formatter]
 * @param {string} [arg]
 * @returns {string}
 */
export function formatDynamicValue(rawVal, formatter = "none", arg = "") {
  const fmt = String(formatter || "none").trim().toLowerCase();
  if (fmt === "fallback") {
    const s = rawVal == null ? "" : String(rawVal);
    return s.trim() === "" ? String(arg || "") : s;
  }
  if (rawVal === null || rawVal === undefined || rawVal === "") {
    return "";
  }
  if (fmt === "currency_usd" || fmt === "currency_cents") {
    return formatInt64CentsUsd(rawVal);
  }
  if (fmt === "int64" || fmt === "integer") {
    return formatInt64Integer(rawVal);
  }
  if (fmt === "date_iso") {
    return formatDateIso(rawVal);
  }
  if (fmt === "truncate") {
    const maxLen = Math.max(1, Math.min(500, Number.parseInt(arg || "120", 10) || 120));
    const s = String(rawVal);
    return s.length > maxLen ? `${s.slice(0, maxLen)}…` : s;
  }
  return String(rawVal);
}

/**
 * Build a safe single-brace or double-brace dynamic tag string.
 * @param {string} path
 * @param {string} [formatter]
 * @returns {string}
 */
export function buildDynamicTagString(path, formatter = "none") {
  const cleanPath = String(path || "").trim();
  if (!/^[a-zA-Z0-9_.-]+$/.test(cleanPath)) {
    throw new GrexSecurityError(`Invalid dynamic tag path "${cleanPath}".`);
  }
  const fmt = String(formatter || "none").trim().toLowerCase();
  if (fmt && fmt !== "none") {
    if (!/^[a-z0-9_]+$/.test(fmt)) {
      throw new GrexSecurityError(`Invalid dynamic formatter "${fmt}".`);
    }
    return `{${cleanPath}|${fmt}}`;
  }
  return `{${cleanPath}}`;
}

/**
 * Insert a dynamic tag into existing text at selection boundaries without breaking existing textContent.
 *
 * @param {string} existingText
 * @param {string} tagText
 * @param {number} [selStart]
 * @param {number} [selEnd]
 * @returns {string}
 */
export function insertTagIntoTextValue(existingText, tagText, selStart = null, selEnd = null) {
  const base = existingText == null ? "" : String(existingText);
  const tag = String(tagText || "");
  if (!tag) {
    return base;
  }
  if (typeof selStart === "number" && Number.isInteger(selStart) && selStart >= 0 && selStart <= base.length) {
    const end = typeof selEnd === "number" && Number.isInteger(selEnd) && selEnd >= selStart ? selEnd : selStart;
    return `${base.slice(0, selStart)}${tag}${base.slice(end)}`;
  }
  if (base === "") {
    return tag;
  }
  return base.endsWith(" ") ? `${base}${tag}` : `${base} ${tag}`;
}

function isValidSlug(s) {
  return typeof s === "string" && /^[a-z0-9][a-z0-9-]{0,79}$/.test(s);
}

/**
 * Validate and normalize a Milestone 2B declarative `query_descriptor`.
 * Rejects un-allowlisted tables, columns, operators, out-of-range limits/offsets, or float coercion on int64 fields.
 *
 * @param {object} raw
 * @returns {object}
 */
export function normalizeQueryDescriptor(raw = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new GrexSecurityError("query_descriptor must be a JSON object.");
  }
  const sourceTable = String(raw.source_table || "entries").trim();
  const schema = QUERY_TABLE_SCHEMAS[sourceTable];
  if (!schema) {
    throw new GrexSecurityError(`Un-allowlisted query source_table "${sourceTable}".`);
  }

  const limitBi = raw.limit !== undefined && raw.limit !== null && raw.limit !== ""
    ? parseStrictInt64BigInt(raw.limit, "limit")
    : 20n;
  if (limitBi < 1n || limitBi > 100n) {
    throw new GrexSecurityError("Query limit must be between 1 and 100.");
  }

  const offsetBi = raw.offset !== undefined && raw.offset !== null && raw.offset !== ""
    ? parseStrictInt64BigInt(raw.offset, "offset")
    : 0n;
  if (offsetBi < 0n || offsetBi > 10000n) {
    throw new GrexSecurityError("Query offset must be between 0 and 10000.");
  }

  const timeoutBi = raw.statement_timeout_ms !== undefined && raw.statement_timeout_ms !== null && raw.statement_timeout_ms !== ""
    ? parseStrictInt64BigInt(raw.statement_timeout_ms, "statement_timeout_ms")
    : 2500n;
  if (timeoutBi < 100n || timeoutBi > 5000n) {
    throw new GrexSecurityError("statement_timeout_ms must be between 100 and 5000.");
  }

  const loopDepthBi = raw.loop_depth !== undefined && raw.loop_depth !== null && raw.loop_depth !== ""
    ? parseStrictInt64BigInt(raw.loop_depth, "loop_depth")
    : 0n;
  if (loopDepthBi < 0n || loopDepthBi > 3n) {
    throw new GrexSecurityError("loop_depth must be between 0 and 3.");
  }

  const ctSlug = String(raw.content_type_slug || "").trim();
  if (ctSlug !== "") {
    if (!schema.supportsContentType) {
      throw new GrexSecurityError(`Table "${sourceTable}" does not support content_type_slug.`);
    }
    if (!isValidSlug(ctSlug)) {
      throw new GrexSecurityError(`Invalid content_type_slug "${ctSlug}".`);
    }
  }

  const taxonomyTerms = [];
  if (Array.isArray(raw.taxonomy_terms)) {
    if (raw.taxonomy_terms.length > 16) {
      throw new GrexSecurityError("Maximum 16 taxonomy_terms allowed.");
    }
    for (const tf of raw.taxonomy_terms) {
      if (!schema.supportsTaxonomy) {
        throw new GrexSecurityError(`Table "${sourceTable}" does not support taxonomy_terms.`);
      }
      if (!tf || typeof tf !== "object") {
        throw new GrexSecurityError("taxonomy_terms entry must be an object.");
      }
      const taxonomy = String(tf.taxonomy || "category").trim();
      const termSlug = String(tf.term_slug || tf.slug || "").trim();
      if (!isValidSlug(taxonomy) || !isValidSlug(termSlug)) {
        throw new GrexSecurityError("Invalid taxonomy or term_slug identifier.");
      }
      taxonomyTerms.push({ taxonomy, term_slug: termSlug });
    }
  }

  const filters = [];
  if (Array.isArray(raw.filters)) {
    if (raw.filters.length > 16) {
      throw new GrexSecurityError("Maximum 16 query filters allowed.");
    }
    for (const flt of raw.filters) {
      if (!flt || typeof flt !== "object") {
        throw new GrexSecurityError("Query filter must be an object.");
      }
      const field = String(flt.field || "").trim();
      const op = String(flt.op || "eq").trim().toLowerCase();
      const kind = schema.fields[field];
      if (!kind) {
        throw new GrexSecurityError(`Un-allowlisted filter field "${field}" for table "${sourceTable}".`);
      }
      if (!QUERY_FILTER_OPERATORS.includes(op)) {
        throw new GrexSecurityError(`Un-allowlisted filter operator "${op}".`);
      }
      if (op === "is_null" || op === "not_null") {
        filters.push({ field, op, value: null });
      } else if (op === "contains") {
        if (kind !== "text") {
          throw new GrexSecurityError(`Operator "contains" requires a TEXT field; "${field}" is ${kind}.`);
        }
        filters.push({ field, op, value: String(flt.value ?? "") });
      } else if (op === "in") {
        const arr = Array.isArray(flt.value)
          ? flt.value
          : String(flt.value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
        if (arr.length === 0 || arr.length > 32) {
          throw new GrexSecurityError('Operator "in" requires 1..32 values.');
        }
        const normArr = arr.map((el) =>
          kind === "int64" ? parseStrictInt64BigInt(el, `filters.${field}`).toString(10) : String(el)
        );
        filters.push({ field, op, value: normArr });
      } else if (kind === "int64") {
        const valStr = parseStrictInt64BigInt(flt.value, `filters.${field}`).toString(10);
        filters.push({ field, op, value: valStr });
      } else {
        filters.push({ field, op, value: String(flt.value ?? "") });
      }
    }
  }

  const sort = [];
  if (Array.isArray(raw.sort)) {
    if (raw.sort.length > 4) {
      throw new GrexSecurityError("Maximum 4 sort clauses allowed.");
    }
    for (const s of raw.sort) {
      if (!s || typeof s !== "object") {
        throw new GrexSecurityError("Sort entry must be an object.");
      }
      const field = String(s.field || "").trim();
      const dir = String(s.dir || "desc").trim().toLowerCase();
      if (!schema.fields[field]) {
        throw new GrexSecurityError(`Un-allowlisted sort field "${field}" for table "${sourceTable}".`);
      }
      if (dir !== "asc" && dir !== "desc") {
        throw new GrexSecurityError(`Invalid sort direction "${dir}".`);
      }
      sort.push({ field, dir });
    }
  }
  if (sort.length === 0) {
    sort.push({ field: schema.defaultSort, dir: "desc" });
  }

  return {
    source_table: sourceTable,
    content_type_slug: ctSlug,
    taxonomy_terms: taxonomyTerms,
    filters,
    sort,
    limit: Number(limitBi),
    offset: Number(offsetBi),
    statement_timeout_ms: Number(timeoutBi),
    loop_depth: Number(loopDepthBi),
  };
}

function isValidEntryVisibilitySubject(subject) {
  if (!subject.startsWith("entry.")) {
    return false;
  }
  const rest = subject
    .replace(/^entry\.custom_fields\./, "")
    .replace(/^entry\.custom_field\./, "")
    .replace(/^entry\./, "");
  return /^[a-z_][a-z0-9_]{0,62}$/.test(rest);
}

/**
 * Validate and normalize declarative server-evaluated `visibility_rules`.
 *
 * @param {object | null} raw
 * @returns {{ mode: "all" | "any", rules: Array<{ subject: string, op: string, value: unknown }> } | null}
 */
export function normalizeVisibilityRules(raw) {
  if (raw === null || raw === undefined) {
    return null;
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new GrexSecurityError("visibility_rules must be an object or null.");
  }
  const mode = String(raw.mode || "all").trim().toLowerCase();
  if (mode !== "all" && mode !== "any") {
    throw new GrexSecurityError(`visibility_rules.mode must be "all" or "any"; got "${mode}".`);
  }
  const rawRules = Array.isArray(raw.rules) ? raw.rules : [];
  if (rawRules.length > 12) {
    throw new GrexSecurityError("Maximum 12 visibility rules allowed.");
  }

  const allowedStatic = new Set(VISIBILITY_SUBJECT_SPECS.map((s) => s.id));
  allowedStatic.add("auth.signed_in");
  allowedStatic.add("auth.role");
  allowedStatic.add("query.total_count");

  const rules = rawRules.map((r) => {
    if (!r || typeof r !== "object" || Array.isArray(r)) {
      throw new GrexSecurityError("Visibility rule must be an object.");
    }
    const subject = String(r.subject || "").trim();
    const op = String(r.op || "eq").trim().toLowerCase();
    if (!allowedStatic.has(subject) && !isValidEntryVisibilitySubject(subject)) {
      throw new GrexSecurityError(`Un-allowlisted visibility subject "${subject}".`);
    }
    if (!VISIBILITY_OPERATORS.includes(op)) {
      throw new GrexSecurityError(`Un-allowlisted visibility operator "${op}".`);
    }
    const spec = VISIBILITY_SUBJECT_SPECS.find((s) => s.id === subject);
    const isInt64Subject =
      spec?.kind === "int64" ||
      subject === "query.total_count" ||
      ["entry.author_id", "entry.price_cents", "entry.stock_qty", "entry.word_count", "entry.list_price_cents"].includes(subject);
    const isNumericOp = op === "gt" || op === "gte" || op === "lt" || op === "lte";

    if (op === "exists" || op === "not_exists") {
      return { subject, op, value: null };
    }
    if (subject === "auth.is_authenticated" || subject === "auth.signed_in") {
      if (op !== "eq" && op !== "neq") {
        throw new GrexSecurityError("Boolean visibility subject supports only eq/neq.");
      }
      const b = r.value === true || r.value === "true" || r.value === "1" || r.value === 1;
      return { subject, op, value: b };
    }
    if (op === "in" || op === "not_in") {
      const arr = Array.isArray(r.value)
        ? r.value
        : String(r.value ?? "").split(",").map((v) => v.trim()).filter(Boolean);
      const norm = (isInt64Subject || isNumericOp)
        ? arr.map((item) => parseStrictInt64BigInt(item, subject).toString(10))
        : arr.map((item) => String(item));
      return { subject, op, value: norm };
    }
    if (isInt64Subject || isNumericOp) {
      const bi = parseStrictInt64BigInt(r.value, subject);
      return { subject, op, value: bi.toString(10) };
    }
    return { subject, op, value: r.value == null ? "" : String(r.value) };
  });

  return { mode, rules };
}

function resolveLocalVisibilitySubject(subject, ctx = {}) {
  if (subject === "auth.is_authenticated" || subject === "auth.signed_in") {
    const val = Boolean(ctx.is_authenticated ?? ctx.auth_is_authenticated);
    return { kind: "bool", found: true, val };
  }
  if (subject === "user.role" || subject === "auth.role") {
    const raw = String(ctx.user_role ?? ctx.auth_user_role ?? "guest").trim().toLowerCase() || "guest";
    return { kind: "text", found: true, val: raw };
  }
  if (subject === "user.id") {
    const raw = ctx.user_id ?? ctx.auth_user_id;
    if (raw == null || raw === "") return { kind: "int64", found: false, val: 0n };
    try {
      const bi = parseStrictInt64BigInt(raw, "user.id");
      return { kind: "int64", found: bi > 0n, val: bi };
    } catch {
      return { kind: "int64", found: false, val: 0n };
    }
  }
  if (subject === "route.slug") {
    const v = String(ctx.route_slug ?? "");
    return { kind: "text", found: v !== "", val: v };
  }
  if (subject === "route.type") {
    const v = String(ctx.route_type ?? "");
    return { kind: "text", found: v !== "", val: v };
  }
  if (subject === "route.path") {
    const v = String(ctx.route_path ?? "");
    return { kind: "text", found: v !== "", val: v };
  }
  if (subject === "query.count" || subject === "query.total_count") {
    const raw = ctx.query_count ?? 0;
    try {
      return { kind: "int64", found: true, val: parseStrictInt64BigInt(raw, "query.count") };
    } catch {
      return { kind: "int64", found: true, val: 0n };
    }
  }
  if (subject === "time.utc_ms") {
    const raw = ctx.time_utc_ms ?? Date.now();
    return { kind: "int64", found: true, val: parseStrictInt64BigInt(raw, "time.utc_ms") };
  }
  if (subject.startsWith("entry.")) {
    const key = subject
      .replace(/^entry\.custom_fields\./, "")
      .replace(/^entry\.custom_field\./, "")
      .replace(/^entry\./, "");
    const flatKey = `entry_${key}`;
    const raw = ctx[flatKey] !== undefined ? ctx[flatKey] : ctx.entry_fields?.[key];
    if (raw === undefined || raw === null) {
      return { kind: "text", found: false, val: "" };
    }
    if (["author_id", "price_cents", "stock_qty", "word_count", "list_price_cents"].includes(key)) {
      try {
        return { kind: "int64", found: true, val: parseStrictInt64BigInt(raw, subject) };
      } catch {
        return { kind: "text", found: true, val: String(raw) };
      }
    }
    return { kind: "text", found: true, val: String(raw) };
  }
  return { kind: "text", found: false, val: "" };
}

/**
 * Evaluate `visibility_rules` against a simulation context, matching GrabLab CMS server semantics.
 *
 * @param {object | null} rulesObj
 * @param {object} [ctx]
 * @returns {boolean}
 */
export function evaluateVisibilityRulesLocal(rulesObj, ctx = {}) {
  if (!rulesObj || typeof rulesObj !== "object") {
    return true;
  }
  const rules = Array.isArray(rulesObj.rules) ? rulesObj.rules : [];
  if (rules.length === 0) {
    return true;
  }
  const mode = rulesObj.mode === "any" ? "any" : "all";
  for (const r of rules) {
    const s = resolveLocalVisibilitySubject(String(r.subject || ""), ctx);
    const op = String(r.op || "eq").toLowerCase();
    let match = false;
    if (op === "exists") {
      match = s.found;
    } else if (op === "not_exists") {
      match = !s.found;
    } else if (s.kind === "bool") {
      const eb = r.value === true || r.value === "true" || r.value === "1" || r.value === 1;
      match = op === "eq" ? Boolean(s.val) === eb : Boolean(s.val) !== eb;
    } else if (s.kind === "int64" || ["gt", "gte", "lt", "lte"].includes(op)) {
      if (!s.found) {
        match = op === "neq";
      } else {
        try {
          const av = typeof s.val === "bigint" ? s.val : parseStrictInt64BigInt(s.val, r.subject);
          if (op === "in" || op === "not_in") {
            const arr = Array.isArray(r.value) ? r.value : [];
            const hit = arr.some((item) => av === parseStrictInt64BigInt(item, r.subject));
            match = op === "in" ? hit : !hit;
          } else {
            const ev = parseStrictInt64BigInt(r.value, r.subject);
            if (op === "eq") match = av === ev;
            else if (op === "neq") match = av !== ev;
            else if (op === "gt") match = av > ev;
            else if (op === "gte") match = av >= ev;
            else if (op === "lt") match = av < ev;
            else if (op === "lte") match = av <= ev;
          }
        } catch {
          match = false;
        }
      }
    } else {
      const astr = s.found ? String(s.val ?? "") : "";
      const estr = r.value == null ? "" : String(r.value);
      if (op === "eq") match = astr === estr;
      else if (op === "neq") match = astr !== estr;
      else if (op === "contains") match = astr.toLowerCase().includes(estr.toLowerCase());
      else if (op === "in" || op === "not_in") {
        const arr = Array.isArray(r.value) ? r.value.map(String) : [];
        const hit = arr.includes(astr);
        match = op === "in" ? hit : !hit;
      }
    }
    if (mode === "all" && !match) return false;
    if (mode === "any" && match) return true;
  }
  return mode === "all";
}

/**
 * Validate a component slug (`^[a-z0-9-]{2,80}$`).
 * @param {unknown} raw
 * @returns {string}
 */
export function normalizeComponentSlug(raw) {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!/^[a-z0-9-]{2,80}$/.test(s)) {
    throw new GrexSecurityError('Component slug must match "^[a-z0-9-]{2,80}$".');
  }
  return s;
}

/**
 * Merge component `prop_schema` defaults with instance `overrides` safely.
 * @param {object} propSchema
 * @param {object} overrides
 * @returns {Record<string, unknown>}
 */
export function resolveComponentPropsContext(propSchema = {}, overrides = {}) {
  const out = {};
  if (propSchema && typeof propSchema === "object") {
    for (const [key, def] of Object.entries(propSchema)) {
      if (def && typeof def === "object" && def.default !== undefined && def.default !== null) {
        if (def.type === "url" && typeof def.default === "string" && !isSafeUrl(def.default)) {
          throw new GrexSecurityError(`Unsafe default URL in component prop "${key}".`);
        }
        out[key] = def.default;
      }
    }
  }
  if (overrides && typeof overrides === "object") {
    for (const [key, val] of Object.entries(overrides)) {
      if (/^[a-z_][a-z0-9_]{0,62}$/.test(key) && val !== undefined && val !== null) {
        const defType = propSchema?.[key]?.type;
        if (defType === "url" && typeof val === "string" && !isSafeUrl(val)) {
          throw new GrexSecurityError(`Unsafe override URL in component prop "${key}".`);
        }
        out[key] = val;
      }
    }
  }
  return out;
}
