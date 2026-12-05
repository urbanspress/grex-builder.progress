/**
 * Grex Theme Builder — Pure Grex JS v1.0.0 Reactive Studio Store (createBuilderStore).
 * Zero Vue, Pinia, React, Node.js, Webpack, or Vite dependencies.
 */

import {
  signal,
  computed,
  batch,
  untrack,
  createTheme,
  createClassManager,
  compileElementStyles,
  computeContrastRatio,
  evaluateWcagContrast,
  GrexSecurityError,
} from "./grex.js";
import {
  buildDefaultNodeForElement,
  cloneJson,
  evaluateSlotDiagnostics,
  exportGrabLabDocument,
  extractPartsMap,
  getNodeId,
  normalizeSlotDocument,
  toGrexJsNode,
} from "./schema.js";
import {
  createCommandStack,
  DEFAULT_MAX_HISTORY,
  executeBuilderCommand,
  findNodeLocation,
  VALID_BREAKPOINTS,
} from "./commands.js";
import {
  DEFAULT_PREVIEW_CONTEXT,
  buildDefaultTemplateRegistry,
  detectTemplateConflicts,
  resolveTemplateForContext,
} from "./templates.js";
import {
  generateDesignSystemMarkdown,
  validateAiLayoutPayload,
} from "./design-system.js";
import {
  buildRevisionSnapshot,
  computeRevisionDiff,
} from "./revisions.js";
import {
  evaluateVisibilityRulesLocal,
  normalizeComponentSlug,
  normalizeQueryDescriptor,
  normalizeVisibilityRules,
  resolveComponentPropsContext,
} from "./nextgen.js";

export const BUILDER_BREAKPOINTS = Object.freeze({
  base: null,                    // Desktop >= 1025px (unwrapped base rules)
  tablet: "(max-width: 1024px)", // Tablet <= 1024px
  mobile: "(max-width: 767px)",  // Mobile <= 767px
});

export const DEFAULT_THEME_CONFIG = Object.freeze({
  tokens: Object.freeze({
    "--grex-color-primary": "#047857",
    "--grex-color-secondary": "#0f172a",
    "--grex-color-accent": "#0d9488",
    "--grex-color-bg": "#f8fafc",
    "--grex-color-surface": "#ffffff",
    "--grex-color-text": "#0f172a",
    "--grex-color-text-muted": "#475569",
    "--grex-color-border": "#cbd5e1",
    "--grex-font-sans": "\"Inter\", system-ui, -apple-system, sans-serif",
    "--grex-font-heading": "\"Inter\", system-ui, -apple-system, sans-serif",
    "--grex-font-mono": "ui-monospace, SFMono-Regular, Menlo, monospace",
    "--grex-text-base": "1rem",
    "--grex-text-sm": "0.875rem",
    "--grex-text-lg": "1.125rem",
    "--grex-text-xl": "1.25rem",
    "--grex-text-2xl": "1.5rem",
    "--grex-leading-normal": "1.5",
    "--grex-leading-tight": "1.2",
    "--grex-space-1": "0.25rem",
    "--grex-space-2": "0.5rem",
    "--grex-space-3": "0.75rem",
    "--grex-space-4": "1rem",
    "--grex-space-5": "1.5rem",
    "--grex-space-6": "2rem",
    "--grex-space-7": "3rem",
    "--grex-space-8": "4rem",
    "--grex-radius-sm": "0.25rem",
    "--grex-radius-md": "0.5rem",
    "--grex-radius-lg": "0.75rem",
    "--grex-shadow-sm": "0 1px 2px rgba(15, 23, 42, 0.08)",
    "--grex-shadow-md": "0 4px 12px rgba(15, 23, 42, 0.12)",
    "--grex-focus-ring": "2px solid #059669",
  }),
  modes: Object.freeze({
    light: Object.freeze({
      "--grex-color-primary": "#047857",
      "--grex-color-secondary": "#0f172a",
      "--grex-color-accent": "#0d9488",
      "--grex-color-bg": "#f8fafc",
      "--grex-color-surface": "#ffffff",
      "--grex-color-text": "#0f172a",
      "--grex-color-text-muted": "#475569",
      "--grex-color-border": "#cbd5e1",
    }),
    dark: Object.freeze({
      "--grex-color-primary": "#10b981",
      "--grex-color-secondary": "#e2e8f0",
      "--grex-color-accent": "#2dd4bf",
      "--grex-color-bg": "#0f172a",
      "--grex-color-surface": "#1e293b",
      "--grex-color-text": "#f8fafc",
      "--grex-color-text-muted": "#94a3b8",
      "--grex-color-border": "#334155",
    }),
  }),
  prefersColorScheme: false,
});

export const DEFAULT_THEME_TOKENS = DEFAULT_THEME_CONFIG;

function normalizeInitialThemeConfig(rawTheme, fallback) {
  const base = cloneJson(fallback || DEFAULT_THEME_CONFIG);
  if (!rawTheme || typeof rawTheme !== "object") {
    return base;
  }
  if (rawTheme.tokens && typeof rawTheme.tokens === "object") {
    base.tokens = { ...base.tokens, ...rawTheme.tokens };
  }
  if (rawTheme.colors && typeof rawTheme.colors === "object") {
    for (const [k, v] of Object.entries(rawTheme.colors)) {
      const tk = k.startsWith("--grex-") ? k : `--grex-${k}`;
      base.tokens[tk] = v;
    }
  }
  if (rawTheme.modes && typeof rawTheme.modes === "object") {
    base.modes = {
      light: { ...(base.modes?.light || {}), ...(rawTheme.modes.light || {}) },
      dark: { ...(base.modes?.dark || {}), ...(rawTheme.modes.dark || {}) },
    };
  }
  if (typeof rawTheme.prefersColorScheme === "boolean") {
    base.prefersColorScheme = rawTheme.prefersColorScheme;
  }
  return base;
}

function buildContrastWarnings(themeCfg, classReg, activeCls, selNode, bp) {
  const warnings = [];
  const baseTokens = themeCfg?.tokens || {};
  const modes = ["light", "dark"];
  const pairs = [
    ["--grex-color-text", "--grex-color-bg", "Body Text on Background"],
    ["--grex-color-text", "--grex-color-surface", "Body Text on Surface"],
    ["--grex-color-text-muted", "--grex-color-bg", "Muted Text on Background"],
    ["--grex-color-text-muted", "--grex-color-surface", "Muted Text on Surface"],
  ];

  for (const mode of modes) {
    const resolved = { ...baseTokens, ...(themeCfg?.modes?.[mode] || {}) };
    for (const [fgTok, bgTok, label] of pairs) {
      const fg = resolved[fgTok];
      const bg = resolved[bgTok];
      const ratio = computeContrastRatio(fg, bg);
      if (ratio !== null && ratio < 4.5) {
        warnings.push({
          code: "GREX-A11Y-001",
          severity: "warning",
          mode,
          fgToken: fgTok,
          bgToken: bgTok,
          fgColor: fg,
          bgColor: bg,
          ratio,
          label: `${label} (${mode})`,
          message: `${ratio.toFixed(2)}:1 — Below WCAG AA 4.5:1 (${fgTok} on ${bgTok} in ${mode})`,
        });
      }
    }
    const primaryBg = resolved["--grex-color-primary"];
    const primaryFg = mode === "dark" ? "#0f172a" : "#ffffff";
    const primaryRatio = computeContrastRatio(primaryFg, primaryBg);
    if (primaryRatio !== null && primaryRatio < 4.5) {
      warnings.push({
        code: "GREX-A11Y-001",
        severity: "warning",
        mode,
        fgToken: primaryFg,
        bgToken: "--grex-color-primary",
        fgColor: primaryFg,
        bgColor: primaryBg,
        ratio: primaryRatio,
        label: `Primary Button Contrast (${mode})`,
        message: `${primaryRatio.toFixed(2)}:1 — Below WCAG AA 4.5:1 (${primaryFg} on --grex-color-primary in ${mode})`,
      });
    }
  }

  const checkStyleObj = (styleMap, scopeLabel, scopeName) => {
    if (!styleMap || typeof styleMap !== "object") {
      return;
    }
    const merged = { ...(styleMap.base || {}), ...(bp !== "base" ? styleMap[bp] || {} : {}) };
    const fg = merged.color;
    const bg = merged["background-color"] || merged.background;
    const ratio = computeContrastRatio(fg, bg);
    if (ratio !== null && ratio < 4.5) {
      warnings.push({
        code: "GREX-A11Y-001",
        severity: "warning",
        mode: scopeLabel,
        fgToken: "color",
        bgToken: "background-color",
        fgColor: fg,
        bgColor: bg,
        ratio,
        label: `${scopeName} (${bp})`,
        message: `${ratio.toFixed(2)}:1 — Below WCAG AA 4.5:1 on ${scopeName}`,
      });
    }
  };

  if (activeCls && classReg?.[activeCls]) {
    checkStyleObj(classReg[activeCls], "class", `.grex-c-${activeCls}`);
  } else if (selNode?.styles) {
    checkStyleObj(selNode.styles, "element", `#${getNodeId(selNode) || "node"}`);
  }

  return warnings;
}

/**
 * Create the signal-driven Grex Theme Builder studio store.
 *
 * @param {object} initialDoc - Raw `grex.elements.json` or normalized slot map
 * @param {{
 *   initialSlot?: string,
 *   maxHistory?: number,
 *   themeConfig?: object,
 *   hasUnpublishedChanges?: boolean
 * }} [options]
 */
export function createBuilderStore(initialDoc, options = {}) {
  const initialSlots = normalizeSlotDocument(initialDoc);
  const slotKeys = Object.keys(initialSlots);
  const startSlot =
    options.initialSlot && initialSlots[options.initialSlot]
      ? options.initialSlot
      : slotKeys.includes("home")
        ? "home"
        : slotKeys[0];

  const commandStack = createCommandStack({
    maxHistory: options.maxHistory ?? DEFAULT_MAX_HISTORY,
  });
  const initialThemeConfig = normalizeInitialThemeConfig(
    options.themeConfig || initialDoc?.theme,
    DEFAULT_THEME_CONFIG
  );
  const initialClassRegistry = cloneJson(
    options.classRegistry || initialDoc?.classes || {}
  );
  const initialTemplateRegistry = buildDefaultTemplateRegistry(
    initialSlots,
    options.templateRegistry || initialDoc?.templateRegistry
  );
  const initialPreviewContext = cloneJson(
    options.previewContext || DEFAULT_PREVIEW_CONTEXT
  );

  const activeSlot = signal(startSlot);
  const documentTree = signal(initialSlots);
  const themeConfig = signal(initialThemeConfig);
  const activeThemeMode = signal(options.initialThemeMode === "dark" ? "dark" : "light");
  const classRegistry = signal(initialClassRegistry);
  const templateRegistry = signal(initialTemplateRegistry);
  const previewContext = signal(initialPreviewContext);
  const activeClassName = signal(null);
  const activeClassState = signal("base");
  const activeBreakpoint = signal("base");
  const selectedNodeId = signal(getNodeId(initialSlots[startSlot]) || null);
  const history = signal(commandStack.createEmptyState());
  const isDirty = signal(false);
  const hasUnpublishedChanges = signal(Boolean(options.hasUnpublishedChanges));
  const saveStatus = signal("idle");
  const lastError = signal(null);
  const lastSavedAt = signal(null);
  const lastPublishedAt = signal(null);
  const revisions = signal(Array.isArray(options.revisions) ? cloneJson(options.revisions) : []);
  const activeRevisionPreview = signal(null);
  const lastAiActorNotice = signal(null);
  const globalComponents = signal(Array.isArray(options.globalComponents) ? cloneJson(options.globalComponents) : []);
  const savedQueryLoops = signal(Array.isArray(options.savedQueryLoops) ? cloneJson(options.savedQueryLoops) : []);
  const visibilitySimulation = signal(
    cloneJson(
      options.visibilitySimulation || {
        is_authenticated: true,
        user_role: "admin",
        query_count: "0",
        route_slug: "",
        route_type: "",
      }
    )
  );
  const serverVisibilityMap = signal({});
  const queryPreviewResult = signal(null);

  const serializeFullState = (slots, themeCfg, clsReg, tplReg) =>
    JSON.stringify({ slots, themeConfig: themeCfg, classRegistry: clsReg, templateRegistry: tplReg });

  let savedBaselineJson = serializeFullState(
    initialSlots,
    initialThemeConfig,
    initialClassRegistry,
    initialTemplateRegistry
  );

  const activeSlotTree = computed(() => {
    const slot = activeSlot.get();
    const tree = documentTree.get();
    return tree[slot] || null;
  });

  const selectedNode = computed(() => {
    const root = activeSlotTree.get();
    const id = selectedNodeId.get();
    if (!root || !id) {
      return null;
    }
    const loc = findNodeLocation(root, id);
    return loc ? loc.node : null;
  });

  const canUndo = computed(() => history.get().undoStack.length > 0);
  const canRedo = computed(() => history.get().redoStack.length > 0);

  const validationReport = computed(() => {
    const root = activeSlotTree.get();
    const tree = documentTree.get();
    if (!root) {
      return {
        ok: false,
        valid: false,
        a11yOk: false,
        errors: [{ code: "GREX-SCHEMA-001", message: "Active template slot is empty." }],
        warnings: [],
        issues: [{ severity: "error", code: "GREX-SCHEMA-001", message: "Active template slot is empty." }],
      };
    }
    return evaluateSlotDiagnostics(root, extractPartsMap(tree));
  });

  const fullDocumentDiagnostics = computed(() => {
    const tree = documentTree.get();
    const partsMap = extractPartsMap(tree);
    const errors = [];
    const warnings = [];
    const bySlot = {};

    for (const [slotName, slotRoot] of Object.entries(tree)) {
      const diag = evaluateSlotDiagnostics(slotRoot, partsMap);
      bySlot[slotName] = diag;
      for (const err of diag.errors) {
        errors.push({ slot: slotName, ...err });
      }
      for (const warn of diag.warnings) {
        warnings.push({ slot: slotName, ...warn });
      }
    }

    const conflicts = detectTemplateConflicts(templateRegistry.get());
    for (const conflict of conflicts) {
      errors.push({ slot: conflict.slot, ...conflict });
    }

    return {
      ok: errors.length === 0,
      errors,
      warnings,
      conflicts,
      bySlot,
    };
  });

  const templateConflicts = computed(() => detectTemplateConflicts(templateRegistry.get()));

  const resolvedActiveTemplate = computed(() => {
    const tpls = templateRegistry.get();
    const slot = activeSlot.get();
    const cleanSlot = slot.startsWith("part:") ? slot.slice(5) : slot;
    return resolveTemplateForContext(tpls, cleanSlot, previewContext.get());
  });

  const contrastWarnings = computed(() =>
    buildContrastWarnings(
      themeConfig.get(),
      classRegistry.get(),
      activeClassName.get(),
      selectedNode.get(),
      activeBreakpoint.get()
    )
  );

  const wcagContrastReport = computed(() => {
    const themeCfg = themeConfig.get();
    const baseTokens = themeCfg?.tokens || {};
    const evals = [];
    for (const mode of ["light", "dark"]) {
      const resolved = { ...baseTokens, ...(themeCfg?.modes?.[mode] || {}) };
      const pairs = [
        ["--grex-color-text", "--grex-color-bg", "Body Text on Background"],
        ["--grex-color-text", "--grex-color-surface", "Body Text on Surface"],
        ["--grex-color-text-muted", "--grex-color-bg", "Muted Text on Background"],
        ["--grex-color-text-muted", "--grex-color-surface", "Muted Text on Surface"],
      ];
      for (const [fgTok, bgTok, label] of pairs) {
        const ev = evaluateWcagContrast(resolved[fgTok], resolved[bgTok]);
        if (ev) {
          evals.push({ ...ev, mode, fgToken: fgTok, bgToken: bgTok, label });
        }
      }
      const primaryBg = resolved["--grex-color-primary"];
      const primaryFg = mode === "dark" ? "#0f172a" : "#ffffff";
      const pev = evaluateWcagContrast(primaryFg, primaryBg);
      if (pev) {
        evals.push({ ...pev, mode, fgToken: primaryFg, bgToken: "--grex-color-primary", label: "Primary Button Text" });
      }
    }
    return evals;
  });

  const compiledCss = computed(() => {
    const tree = documentTree.get();
    const themeCfg = themeConfig.get();
    const clsReg = classRegistry.get();
    const partsMap = extractPartsMap(tree);
    const grexNodes = [];
    for (const rootNode of Object.values(tree)) {
      if (rootNode) {
        grexNodes.push(toGrexJsNode(rootNode, partsMap, 0));
      }
    }
    const themeManager = createTheme(themeCfg);
    const tokensCss = themeManager.compileCss();

    const classMgr = createClassManager({ prefix: "grex-c-" });
    for (const [clsName, clsStyles] of Object.entries(clsReg || {})) {
      classMgr.registerClass(clsName, clsStyles || {});
    }
    const classesCss = classMgr.compileCss({ breakpoints: BUILDER_BREAKPOINTS });
    const elementCss = compileElementStyles(grexNodes, { breakpoints: BUILDER_BREAKPOINTS });
    const builderCss = [tokensCss, classesCss, elementCss].filter(Boolean).join("\n");
    return {
      tokensCss,
      classesCss,
      elementCss,
      builderCss,
    };
  });

  const designSystemMarkdown = computed(() =>
    generateDesignSystemMarkdown({
      slots: documentTree.get(),
      themeConfig: themeConfig.get(),
      classRegistry: classRegistry.get(),
      templateRegistry: templateRegistry.get(),
    })
  );

  function syncDirtyState(nextSlots, nextTheme, nextClasses, nextTemplates) {
    isDirty.set(
      serializeFullState(nextSlots, nextTheme, nextClasses, nextTemplates) !== savedBaselineJson
    );
  }

  function selectSlot(slotName) {
    const tree = documentTree.peek();
    if (!tree[slotName]) {
      throw new Error(`Unknown template slot "${String(slotName)}".`);
    }
    batch(() => {
      activeSlot.set(slotName);
      selectedNodeId.set(getNodeId(tree[slotName]) || null);
      lastError.set(null);
    });
  }

  function selectNode(nodeId) {
    const root = activeSlotTree.peek();
    if (!nodeId) {
      selectedNodeId.set(null);
      return null;
    }
    const loc = root ? findNodeLocation(root, nodeId) : null;
    if (!loc) {
      return null;
    }
    selectedNodeId.set(nodeId);
    return loc.node;
  }

  function setBreakpoint(bp) {
    const clean = String(bp || "base");
    if (!VALID_BREAKPOINTS.includes(clean)) {
      throw new GrexSecurityError(`Invalid breakpoint "${clean}".`);
    }
    activeBreakpoint.set(clean);
    activeClassState.set("base");
  }

  function setThemeMode(mode) {
    const clean = String(mode || "light").toLowerCase();
    if (clean !== "light" && clean !== "dark") {
      throw new GrexSecurityError(`Invalid theme mode "${clean}".`);
    }
    activeThemeMode.set(clean);
  }

  function setActiveClass(className) {
    if (!className) {
      activeClassName.set(null);
      return null;
    }
    const clean = String(className).trim();
    const reg = classRegistry.peek();
    if (!(clean in reg)) {
      throw new Error(`Unregistered class "${clean}".`);
    }
    activeClassName.set(clean);
    return clean;
  }

  function setPreviewContext(patch) {
    const cur = previewContext.peek();
    const next = { ...cur, ...(patch || {}) };
    previewContext.set(next);
    return next;
  }

  function dispatch(rawCommand, meta = {}) {
    const currentState = untrack(() => ({
      slots: documentTree.get(),
      themeConfig: themeConfig.get(),
      classRegistry: classRegistry.get(),
      templateRegistry: templateRegistry.get(),
    }));
    const currentHistory = untrack(() => history.get());

    const { nextState, record } = executeBuilderCommand(currentState, rawCommand, meta);
    const nextHistory = commandStack.pushRecord(currentHistory, record);

    batch(() => {
      documentTree.set(nextState.slots);
      themeConfig.set(nextState.themeConfig);
      classRegistry.set(nextState.classRegistry);
      templateRegistry.set(nextState.templateRegistry);
      history.set(nextHistory);
      syncDirtyState(
        nextState.slots,
        nextState.themeConfig,
        nextState.classRegistry,
        nextState.templateRegistry
      );
      hasUnpublishedChanges.set(true);
      lastError.set(null);
      if (saveStatus.peek() === "error" || saveStatus.peek() === "published" || saveStatus.peek() === "saved") {
        saveStatus.set("idle");
      }
      if (rawCommand.type === "insertNode") {
        const insertedId = getNodeId(rawCommand.node);
        if (insertedId) {
          selectedNodeId.set(insertedId);
        }
      } else if (rawCommand.type === "deleteNode") {
        const curSel = selectedNodeId.peek();
        if (curSel === rawCommand.nodeId) {
          const slotRoot = nextState.slots[rawCommand.slot];
          selectedNodeId.set(getNodeId(slotRoot) || null);
        }
      } else if (rawCommand.type === "replaceTree") {
        const slotRoot = nextState.slots[rawCommand.slot];
        selectedNodeId.set(getNodeId(slotRoot) || null);
      } else if (rawCommand.type === "applyAiLayout") {
        if (activeSlot.peek() === rawCommand.slot) {
          const slotRoot = nextState.slots[rawCommand.slot];
          selectedNodeId.set(getNodeId(slotRoot) || null);
        }
        lastAiActorNotice.set({
          actor: record.actor,
          slot: rawCommand.slot,
          summary: rawCommand.summary || "Updated by Grex AI",
          timestamp: record.timestamp,
        });
      } else if (rawCommand.type === "upsertClass") {
        const curActiveCls = activeClassName.peek();
        if (rawCommand.action === "delete" && curActiveCls === rawCommand.name) {
          activeClassName.set(null);
        } else if (rawCommand.action === "rename" && curActiveCls === rawCommand.name) {
          activeClassName.set(rawCommand.nextName);
        }
      }
    });

    return record;
  }

  function undo() {
    const currentState = untrack(() => ({
      slots: documentTree.get(),
      themeConfig: themeConfig.get(),
      classRegistry: classRegistry.get(),
      templateRegistry: templateRegistry.get(),
    }));
    const currentHistory = untrack(() => history.get());
    const stepped = commandStack.stepUndo(currentState, currentHistory);
    if (!stepped) {
      return false;
    }
    const { nextState } = stepped;
    batch(() => {
      documentTree.set(nextState.slots);
      themeConfig.set(nextState.themeConfig);
      classRegistry.set(nextState.classRegistry);
      templateRegistry.set(nextState.templateRegistry);
      history.set(stepped.nextHistory);
      syncDirtyState(
        nextState.slots,
        nextState.themeConfig,
        nextState.classRegistry,
        nextState.templateRegistry
      );
      hasUnpublishedChanges.set(true);
      lastError.set(null);
      const curSlotRoot = nextState.slots[activeSlot.peek()];
      const curSel = selectedNodeId.peek();
      if (!curSel || !findNodeLocation(curSlotRoot, curSel)) {
        selectedNodeId.set(getNodeId(curSlotRoot) || null);
      }
      const curCls = activeClassName.peek();
      if (curCls && !(curCls in nextState.classRegistry)) {
        activeClassName.set(null);
      }
      if (stepped.entry?.actor === "groxy-ai") {
        lastAiActorNotice.set(null);
      }
    });
    return true;
  }

  function redo() {
    const currentState = untrack(() => ({
      slots: documentTree.get(),
      themeConfig: themeConfig.get(),
      classRegistry: classRegistry.get(),
      templateRegistry: templateRegistry.get(),
    }));
    const currentHistory = untrack(() => history.get());
    const stepped = commandStack.stepRedo(currentState, currentHistory);
    if (!stepped) {
      return false;
    }
    const { nextState } = stepped;
    batch(() => {
      documentTree.set(nextState.slots);
      themeConfig.set(nextState.themeConfig);
      classRegistry.set(nextState.classRegistry);
      templateRegistry.set(nextState.templateRegistry);
      history.set(stepped.nextHistory);
      syncDirtyState(
        nextState.slots,
        nextState.themeConfig,
        nextState.classRegistry,
        nextState.templateRegistry
      );
      hasUnpublishedChanges.set(true);
      lastError.set(null);
      const curSlotRoot = nextState.slots[activeSlot.peek()];
      const curSel = selectedNodeId.peek();
      if (!curSel || !findNodeLocation(curSlotRoot, curSel)) {
        selectedNodeId.set(getNodeId(curSlotRoot) || null);
      }
      const curCls = activeClassName.peek();
      if (curCls && !(curCls in nextState.classRegistry)) {
        activeClassName.set(null);
      }
      if (stepped.entry?.actor === "groxy-ai") {
        lastAiActorNotice.set(null);
      }
    });
    return true;
  }

  function insertElement(elementType, parentId = null, index = undefined, meta = {}) {
    const slot = activeSlot.peek();
    const root = documentTree.peek()[slot];
    const targetParent = parentId || getNodeId(root);
    const node = buildDefaultNodeForElement(elementType);
    dispatch({ type: "insertNode", slot, parentId: targetParent, index, node }, meta);
    return node;
  }

  function deleteElement(nodeId, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "deleteNode", slot, nodeId }, meta);
  }

  function moveElement(nodeId, targetParentId, targetIndex, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "moveNode", slot, nodeId, targetParentId, targetIndex }, meta);
  }

  function updateNodeProps(nodeId, patch, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "updateProps", slot, nodeId, patch }, meta);
  }

  function updateNodeStyles(nodeId, stylesPatch, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "updateStyles", slot, nodeId, stylesPatch }, meta);
  }

  function updateNodeTag(nodeId, nextTag, meta = {}) {
    return updateNodeProps(nodeId, { tag: nextTag }, meta);
  }

  function setThemeToken(mode, token, value, meta = {}) {
    return dispatch({ type: "setThemeToken", mode, token, value }, meta);
  }

  function createClass(name, styles = {}, attachToSelected = true, meta = {}) {
    const rec = dispatch({ type: "upsertClass", action: "create", name, styles }, meta);
    const selId = selectedNodeId.peek();
    const slot = activeSlot.peek();
    if (attachToSelected && selId && slot) {
      dispatch({ type: "assignClass", slot, nodeId: selId, className: name, attached: true }, meta);
    }
    activeClassName.set(name);
    return rec;
  }

  function renameClass(name, nextName, meta = {}) {
    return dispatch({ type: "upsertClass", action: "rename", name, nextName }, meta);
  }

  function duplicateClass(name, nextName, attachToSelected = false, meta = {}) {
    const rec = dispatch({ type: "upsertClass", action: "duplicate", name, nextName }, meta);
    const selId = selectedNodeId.peek();
    const slot = activeSlot.peek();
    if (attachToSelected && selId && slot) {
      dispatch({ type: "assignClass", slot, nodeId: selId, className: nextName, attached: true }, meta);
    }
    activeClassName.set(nextName);
    return rec;
  }

  function deleteClass(name, meta = {}) {
    return dispatch({ type: "upsertClass", action: "delete", name }, meta);
  }

  function assignClass(nodeId, className, attached = true, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "assignClass", slot, nodeId, className, attached }, meta);
  }

  function setBreakpointStyle(patch, opts = {}, meta = {}) {
    const targetCls = opts.target === "class" ? opts.className : opts.target === "node" ? null : activeClassName.peek();
    const clsState = activeClassState.peek();
    const breakpoint =
      opts.state ||
      opts.breakpoint ||
      (targetCls && clsState !== "base" ? clsState : activeBreakpoint.peek());
    if (targetCls) {
      return dispatch(
        { type: "setBreakpointStyle", target: "class", className: targetCls, breakpoint, patch },
        meta
      );
    }
    const slot = opts.slot || activeSlot.peek();
    const nodeId = opts.nodeId || selectedNodeId.peek();
    return dispatch(
      { type: "setBreakpointStyle", target: "node", slot, nodeId, breakpoint: opts.breakpoint || activeBreakpoint.peek(), patch },
      meta
    );
  }

  function setClassState(stateKey) {
    const clean = String(stateKey || "base").trim();
    if (!["base", "hover", "focus", "focus_visible", "focus-visible", "active", "tablet", "mobile"].includes(clean)) {
      throw new GrexSecurityError(`Invalid class state "${clean}".`);
    }
    activeClassState.set(clean);
    return clean;
  }

  function setTemplateConditions(templateId, conditions, priority, meta = {}) {
    return dispatch({ type: "setTemplateConditions", templateId, conditions, priority }, meta);
  }

  function createTemplate(templateSpec, meta = {}) {
    return dispatch({ type: "upsertTemplate", action: "create", template: templateSpec }, meta);
  }

  function deleteTemplate(templateId, meta = {}) {
    return dispatch({ type: "upsertTemplate", action: "delete", templateId }, meta);
  }

  function configureQueryLoop(nodeId, queryLoop, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "configureQueryLoop", slot, nodeId, queryLoop }, meta);
  }

  function bindDynamicField(nodeId, prop, token, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "bindDynamicField", slot, nodeId, prop, token }, meta);
  }

  function bindMediaAsset(nodeId, mediaPayload, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "bindMediaAsset", slot, nodeId, ...(mediaPayload || {}) }, meta);
  }

  function bindNavigationMenu(nodeId, location, items = undefined, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "bindNavigationMenu", slot, nodeId, location, items }, meta);
  }

  function configureVisibilityRules(nodeId, visibilityRules, meta = {}) {
    const slot = activeSlot.peek();
    const normalized = normalizeVisibilityRules(visibilityRules);
    return dispatch({ type: "configureVisibilityRules", slot, nodeId, visibilityRules: normalized }, meta);
  }

  function convertNodeToComponent(nodeId, componentInfo = {}, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch(
      {
        type: "convertNodeToComponent",
        slot,
        nodeId,
        componentId: componentInfo.componentId || componentInfo.id || "",
        slug: componentInfo.slug || componentInfo.name || "component",
        name: componentInfo.name || componentInfo.slug || "component",
        overrides: componentInfo.overrides || {},
      },
      meta
    );
  }

  function detachComponentInstance(nodeId, detachedTree, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "detachComponentInstance", slot, nodeId, detachedTree }, meta);
  }

  function updateComponentOverrides(nodeId, overrides, propSchema = {}, meta = {}) {
    const slot = activeSlot.peek();
    return dispatch({ type: "updateComponentOverrides", slot, nodeId, overrides, propSchema }, meta);
  }

  function setVisibilitySimulation(patch = {}) {
    const cur = visibilitySimulation.peek() || {};
    const next = { ...cur, ...patch };
    visibilitySimulation.set(next);
    return next;
  }

  function setServerVisibilityResult(nodeId, visible) {
    const cur = serverVisibilityMap.peek() || {};
    serverVisibilityMap.set({ ...cur, [nodeId]: Boolean(visible) });
  }

  function clearServerVisibilityResults() {
    serverVisibilityMap.set({});
  }

  async function previewQuery(descriptor, transport) {
    const norm = normalizeQueryDescriptor(descriptor);
    if (transport && typeof transport.previewQueryDescriptor === "function") {
      const res = await transport.previewQueryDescriptor(norm);
      if (res && res.ok !== false) {
        const data = res.data || res;
        queryPreviewResult.set(data);
        return { ok: true, data };
      }
      return { ok: false, error: res?.error || "Query preview failed", data: res?.data };
    }
    return { ok: false, error: "transport.previewQueryDescriptor is not available" };
  }

  async function loadQueryLoops(transport) {
    if (!transport || typeof transport.listQueryLoops !== "function") {
      return { ok: false, query_loops: [] };
    }
    const res = await transport.listQueryLoops();
    if (res && res.ok !== false) {
      const list = res.data?.query_loops || res.query_loops || [];
      savedQueryLoops.set(cloneJson(list));
      return { ok: true, query_loops: list };
    }
    return { ok: false, error: res?.error || "Failed to load query loops", query_loops: [] };
  }

  async function saveNamedQueryLoop(payload, transport) {
    const norm = normalizeQueryDescriptor(payload?.descriptor || payload?.query_descriptor || {});
    if (!transport || typeof transport.saveQueryLoop !== "function") {
      return { ok: false, error: "transport.saveQueryLoop is not available" };
    }
    const res = await transport.saveQueryLoop({
      slug: normalizeComponentSlug(payload?.slug || payload?.name || "query-loop"),
      name: String(payload?.name || payload?.slug || "Saved Query Loop").trim(),
      descriptor: norm,
    });
    if (res && res.ok !== false) {
      const ql = res.data?.query_loop || res.query_loop;
      if (ql) {
        savedQueryLoops.set([ql, ...(savedQueryLoops.peek() || []).filter((x) => x.id !== ql.id)]);
      }
      return { ok: true, query_loop: ql };
    }
    return { ok: false, error: res?.error || "Failed to save query loop", status: res?.status, data: res?.data };
  }

  async function evaluateNodeVisibility(node, transport) {
    const rules = node?.visibility_rules || null;
    const sim = visibilitySimulation.peek() || {};
    const nid = getNodeId(node);
    if (transport && typeof transport.evaluateVisibility === "function") {
      const res = await transport.evaluateVisibility({
        visibility_rules: rules,
        context: sim,
        tree: node,
      });
      if (res && res.ok !== false) {
        const data = res.data || res;
        if (nid) {
          setServerVisibilityResult(nid, Boolean(data.visible));
        }
        return { ok: true, visible: Boolean(data.visible), rendered_html: data.rendered_html || "" };
      }
      return { ok: false, error: res?.error || "Visibility evaluation failed" };
    }
    const localVis = evaluateVisibilityRulesLocal(rules, sim);
    if (nid) {
      setServerVisibilityResult(nid, localVis);
    }
    return { ok: true, visible: localVis, rendered_html: "" };
  }

  async function loadComponents(transport) {
    if (!transport || typeof transport.listComponents !== "function") {
      return { ok: false, components: [] };
    }
    const res = await transport.listComponents();
    if (res && res.ok !== false) {
      const list = res.data?.components || res.components || [];
      globalComponents.set(cloneJson(list));
      return { ok: true, components: list };
    }
    return { ok: false, error: res?.error || "Failed to load components", components: [] };
  }

  async function saveNodeAsComponent(nodeId, metaPayload = {}, transport) {
    const root = activeSlotTree.peek();
    const loc = root ? findNodeLocation(root, nodeId) : null;
    if (!loc || !loc.parent) {
      return { ok: false, error: "Select a non-root element to save as a Global Synced Component." };
    }
    const slug = normalizeComponentSlug(metaPayload.slug || metaPayload.name || "component");
    const name = String(metaPayload.name || slug).trim();
    const category = String(metaPayload.category || "custom").trim().toLowerCase();
    const treeCopy = cloneJson(loc.node);
    const propSchema = metaPayload.prop_schema || {};
    const visRules = loc.node.visibility_rules || null;
    const slotName = activeSlot.peek();
    const scopeType = slotName.startsWith("part:") ? "part" : "template";
    const scopeKey = slotName.startsWith("part:") ? slotName.slice(5) : slotName;

    let comp = null;
    if (transport && typeof transport.createComponent === "function") {
      const res = await transport.createComponent({
        slug,
        name,
        category,
        description: String(metaPayload.description || ""),
        tree: treeCopy,
        prop_schema: propSchema,
        visibility_rules: visRules,
      });
      if (!res || res.ok === false) {
        return { ok: false, status: res?.status, error: res?.error || "Failed to save component", data: res?.data };
      }
      comp = res.data?.component || res.component;
      if (comp && typeof transport.registerComponentUsage === "function") {
        await transport.registerComponentUsage(comp.id, {
          scope_type: scopeType,
          scope_key: scopeKey,
          node_id: nodeId,
          overrides: {},
        });
        comp = { ...comp, usages_count: (comp.usages_count || 0) + 1 };
      }
    } else {
      comp = {
        id: `cmp_local_${slug}`,
        slug,
        name,
        category,
        tree: treeCopy,
        prop_schema: propSchema,
        visibility_rules: visRules,
        version: 1,
        content_sha256: "",
        usages_count: 1,
      };
    }

    globalComponents.set([comp, ...(globalComponents.peek() || []).filter((c) => c.id !== comp.id)]);
    convertNodeToComponent(nodeId, { componentId: comp.id, slug: comp.slug, name: comp.name, overrides: {} });
    return { ok: true, component: comp };
  }

  async function updateMasterComponent(componentId, payload, transport) {
    if (!transport || typeof transport.updateComponent !== "function") {
      const list = (globalComponents.peek() || []).map((c) =>
        c.id === componentId ? { ...c, ...payload, version: (c.version || 1) + 1 } : c
      );
      globalComponents.set(list);
      return { ok: true, component: list.find((c) => c.id === componentId) };
    }
    const res = await transport.updateComponent(componentId, payload);
    if (!res || res.ok === false) {
      return { ok: false, status: res?.status, error: res?.error || "Update failed", data: res?.data };
    }
    const updated = res.data?.component || res.component;
    if (updated) {
      globalComponents.set((globalComponents.peek() || []).map((c) => (c.id === updated.id ? updated : c)));
    }
    return { ok: true, component: updated, propagated_usages_count: res.data?.propagated_usages_count ?? 0 };
  }

  async function deleteMasterComponent(componentId, transport) {
    if (!transport || typeof transport.deleteComponent !== "function") {
      return { ok: false, error: "transport.deleteComponent is not available" };
    }
    const res = await transport.deleteComponent(componentId);
    if (!res || res.ok === false) {
      return {
        ok: false,
        status: res?.status || 400,
        error: res?.data?.error || res?.error || "Delete failed",
        message: res?.data?.message || res?.error || "Delete failed",
        usages: res?.data?.usages || [],
      };
    }
    globalComponents.set((globalComponents.peek() || []).filter((c) => c.id !== componentId));
    return { ok: true, deleted_id: componentId };
  }

  async function rollbackMasterComponent(componentId, targetPayload, transport) {
    if (!transport || typeof transport.rollbackComponent !== "function") {
      return { ok: false, error: "transport.rollbackComponent is not available" };
    }
    const res = await transport.rollbackComponent(componentId, targetPayload);
    if (!res || res.ok === false) {
      return { ok: false, status: res?.status, error: res?.error || "Rollback failed", data: res?.data };
    }
    const restored = res.data?.component || res.component;
    if (restored) {
      globalComponents.set((globalComponents.peek() || []).map((c) => (c.id === restored.id ? restored : c)));
    }
    return {
      ok: true,
      component: restored,
      rolled_back_to_version: res.data?.rolled_back_to_version,
      propagated_usages_count: res.data?.propagated_usages_count ?? 0,
    };
  }

  async function detachComponent(nodeId, transport) {
    const root = activeSlotTree.peek();
    const loc = root ? findNodeLocation(root, nodeId) : null;
    if (!loc || !loc.parent) {
      return { ok: false, error: "Synced component node not found." };
    }
    const props = loc.node.props || {};
    const slug = String(props.slug || props.name || "").trim();
    const comps = globalComponents.peek() || [];
    const comp = comps.find((c) => (props.component_id && c.id === props.component_id) || c.slug === slug);
    const slotName = activeSlot.peek();
    const scopeType = slotName.startsWith("part:") ? "part" : "template";
    const scopeKey = slotName.startsWith("part:") ? slotName.slice(5) : slotName;

    let detachedTree = comp?.tree ? cloneJson(comp.tree) : {
      id: nodeId,
      element: "Section",
      tag: "section",
      props: { id: nodeId, label: `Detached ${slug || "component"}` },
      children: [],
    };
    if (comp && transport && typeof transport.detachComponentUsage === "function") {
      const res = await transport.detachComponentUsage(comp.id, {
        scope_type: scopeType,
        scope_key: scopeKey,
        node_id: nodeId,
      });
      if (res && res.ok !== false && res.data?.detached_tree) {
        detachedTree = res.data.detached_tree;
      } else if (res && res.status && res.status !== 404) {
        return { ok: false, status: res.status, error: res.error || "Detach failed" };
      }
      if (typeof transport.listComponents === "function") {
        await loadComponents(transport);
      }
    } else if (comp) {
      const merged = resolveComponentPropsContext(comp.prop_schema || {}, props.overrides || {});
      if (Object.keys(merged).length > 0 && detachedTree.props) {
        detachedTree.props = { ...detachedTree.props, ...merged };
      }
    }

    detachComponentInstance(nodeId, detachedTree);
    return { ok: true, detachedTree };
  }

  function replaceSlotTree(slot, nextTree, meta = {}) {
    return dispatch({ type: "replaceTree", slot, nextTree }, meta);
  }

  function exportDocument() {
    return exportGrabLabDocument(
      untrack(() => documentTree.get()),
      {
        theme: untrack(() => themeConfig.get()),
        classes: untrack(() => classRegistry.get()),
        templateRegistry: untrack(() => templateRegistry.get()),
      }
    );
  }

  async function saveDraft(transport) {
    if (!transport || typeof transport.saveDraft !== "function") {
      throw new TypeError("saveDraft(transport) requires transport.saveDraft(payload).");
    }
    const diag = untrack(() => fullDocumentDiagnostics.get());
    if (diag.errors.some((e) => e.code === "GREX-SCHEMA-001")) {
      const msg = diag.errors[0].message;
      batch(() => {
        saveStatus.set("error");
        lastError.set(msg);
      });
      return { ok: false, error: msg };
    }

    saveStatus.set("saving");
    lastError.set(null);
    const exportedDoc = exportDocument();
    const historySnapshot = cloneJson(untrack(() => history.get()));

    try {
      const res = await transport.saveDraft({
        document: exportedDoc,
        history: historySnapshot,
      });
      if (res && res.ok === false) {
        const msg = res.error || "Failed to save draft.";
        batch(() => {
          saveStatus.set("error");
          lastError.set(msg);
        });
        return { ok: false, error: msg };
      }
      savedBaselineJson = serializeFullState(
        untrack(() => documentTree.get()),
        untrack(() => themeConfig.get()),
        untrack(() => classRegistry.get()),
        untrack(() => templateRegistry.get())
      );
      batch(() => {
        isDirty.set(false);
        saveStatus.set("saved");
        lastSavedAt.set(new Date().toISOString());
        lastError.set(null);
      });
      return { ok: true, result: res };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      batch(() => {
        saveStatus.set("error");
        lastError.set(msg);
      });
      return { ok: false, error: msg };
    }
  }

  async function publish(transport) {
    if (!transport || typeof transport.publish !== "function") {
      throw new TypeError("publish(transport) requires transport.publish(payload).");
    }

    const diag = untrack(() => fullDocumentDiagnostics.get());
    if (!diag.ok) {
      const first = diag.errors[0];
      const msg = `Publish blocked (${first.slot}: ${first.code}): ${first.message}`;
      batch(() => {
        saveStatus.set("error");
        lastError.set(msg);
      });
      return { ok: false, error: msg, diagnostics: diag };
    }

    saveStatus.set("publishing");
    lastError.set(null);

    const exportedDoc = exportDocument();
    const css = untrack(() => compiledCss.get());
    const designSystemMd = untrack(() => designSystemMarkdown.get());

    try {
      const res = await transport.publish({
        document: exportedDoc,
        tokensCss: css.tokensCss,
        builderCss: css.builderCss,
        designSystemMd,
      });
      if (res && res.ok === false) {
        const msg = res.error || "Publish failed.";
        batch(() => {
          saveStatus.set("error");
          lastError.set(msg);
        });
        return { ok: false, error: msg };
      }
      savedBaselineJson = serializeFullState(
        untrack(() => documentTree.get()),
        untrack(() => themeConfig.get()),
        untrack(() => classRegistry.get()),
        untrack(() => templateRegistry.get())
      );
      const revMeta = res?.data?.revision || res?.revision || null;
      batch(() => {
        isDirty.set(false);
        hasUnpublishedChanges.set(false);
        saveStatus.set("published");
        lastPublishedAt.set(new Date().toISOString());
        lastError.set(null);
        if (revMeta && !revMeta.deduplicated) {
          const prevRevs = revisions.peek() || [];
          if (!prevRevs.some((r) => r.id === revMeta.id)) {
            revisions.set([revMeta, ...prevRevs]);
          }
        }
      });
      return { ok: true, result: res, css, designSystemMd };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      batch(() => {
        saveStatus.set("error");
        lastError.set(msg);
      });
      return { ok: false, error: msg };
    }
  }

  function applyAiLayout(payload, meta = {}) {
    const curSlots = untrack(() => documentTree.get());
    const curTheme = untrack(() => themeConfig.get());
    const validation = validateAiLayoutPayload(payload, {
      themeConfig: curTheme,
      parts: extractPartsMap(curSlots),
      allowedSlots: Object.keys(curSlots),
    });

    if (!validation.ok) {
      lastError.set(validation.error);
      return validation;
    }

    const raw = payload && typeof payload === "object" && payload.arguments ? payload.arguments : payload;
    const actor = typeof meta.actor === "string" && meta.actor ? meta.actor : String(raw.actor || "groxy-ai");
    const summary = String(raw.summary || "Updated by Grex AI");

    const record = dispatch(
      {
        type: "applyAiLayout",
        slot: validation.slot,
        nextTree: validation.normalizedTree,
        summary,
      },
      { actor }
    );

    return {
      ok: true,
      status: 200,
      slot: validation.slot,
      actor,
      record,
      issues: validation.issues || [],
    };
  }

  function applyRestoredDocument(doc) {
    const nextSlots = normalizeSlotDocument(doc);
    const nextTheme = normalizeInitialThemeConfig(doc?.theme, DEFAULT_THEME_CONFIG);
    const nextClasses = cloneJson(doc?.classes || {});
    const nextTemplates = buildDefaultTemplateRegistry(nextSlots, doc?.templateRegistry || doc?.conditional_rules);

    savedBaselineJson = serializeFullState(nextSlots, nextTheme, nextClasses, nextTemplates);

    batch(() => {
      documentTree.set(nextSlots);
      themeConfig.set(nextTheme);
      classRegistry.set(nextClasses);
      templateRegistry.set(nextTemplates);
      activeRevisionPreview.set(null);
      isDirty.set(false);
      hasUnpublishedChanges.set(false);
      saveStatus.set("published");
      lastPublishedAt.set(new Date().toISOString());
      lastError.set(null);

      const curSlot = activeSlot.peek();
      const targetSlot = nextSlots[curSlot] ? curSlot : Object.keys(nextSlots)[0];
      if (targetSlot !== curSlot) {
        activeSlot.set(targetSlot);
      }
      const rootNode = nextSlots[targetSlot];
      const curSel = selectedNodeId.peek();
      if (!curSel || !findNodeLocation(rootNode, curSel)) {
        selectedNodeId.set(getNodeId(rootNode) || null);
      }
      const curCls = activeClassName.peek();
      if (curCls && !(curCls in nextClasses)) {
        activeClassName.set(null);
      }
    });

    return exportDocument();
  }

  function computeDiffAgainstCurrent(targetSnapshot) {
    const currentSnapshot = buildRevisionSnapshot(exportDocument());
    return computeRevisionDiff(targetSnapshot, currentSnapshot);
  }

  async function loadRevisions(transport) {
    if (!transport || typeof transport.listRevisions !== "function") {
      return { ok: false, revisions: [] };
    }
    const res = await transport.listRevisions();
    if (res && res.ok !== false) {
      const list = res.data?.revisions || res.revisions || [];
      revisions.set(cloneJson(list));
      return { ok: true, revisions: list };
    }
    return { ok: false, error: res?.error || "Failed to load revisions", revisions: [] };
  }

  async function inspectRevision(revisionId, transport) {
    if (!transport || typeof transport.getRevision !== "function") {
      return { ok: false, error: "transport.getRevision() is required." };
    }
    const res = await transport.getRevision(revisionId);
    if (!res || res.ok === false) {
      return { ok: false, error: res?.error || "Failed to load revision details." };
    }
    const payload = res.data || res;
    const rev = payload.revision || payload;
    const snapshot = rev.snapshot || payload.snapshot || null;
    const diff =
      payload.diff || (snapshot ? computeDiffAgainstCurrent(snapshot) : null);
    return { ok: true, revision: rev, snapshot, diff };
  }

  function previewRevision(revisionPayload) {
    if (!revisionPayload || typeof revisionPayload !== "object") {
      activeRevisionPreview.set(null);
      return null;
    }
    const snapshot = buildRevisionSnapshot(revisionPayload.snapshot || revisionPayload);
    const diff = revisionPayload.diff || computeDiffAgainstCurrent(snapshot);
    const next = {
      revision: revisionPayload.revision || revisionPayload,
      snapshot,
      diff,
    };
    activeRevisionPreview.set(next);
    return next;
  }

  function clearRevisionPreview() {
    activeRevisionPreview.set(null);
  }

  async function restoreRevision(revisionId, transport) {
    if (!transport || typeof transport.restoreRevision !== "function") {
      throw new TypeError("restoreRevision(id, transport) requires transport.restoreRevision(id).");
    }
    saveStatus.set("publishing");
    lastError.set(null);
    try {
      const res = await transport.restoreRevision(revisionId);
      if (!res || res.ok === false) {
        const msg = res?.error || "Revision restore failed.";
        batch(() => {
          saveStatus.set("error");
          lastError.set(msg);
        });
        return { ok: false, error: msg };
      }
      const data = res.data || res;
      if (data.document) {
        applyRestoredDocument(data.document);
      } else {
        activeRevisionPreview.set(null);
        saveStatus.set("published");
      }
      if (data.revision) {
        const prevRevs = revisions.peek() || [];
        if (!prevRevs.some((r) => r.id === data.revision.id)) {
          revisions.set([data.revision, ...prevRevs]);
        }
      } else if (typeof transport.listRevisions === "function") {
        await loadRevisions(transport);
      }
      return { ok: true, result: data };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      batch(() => {
        saveStatus.set("error");
        lastError.set(msg);
      });
      return { ok: false, error: msg };
    }
  }

  return {
    // Reactive signals
    activeSlot,
    documentTree,
    themeConfig,
    activeThemeMode,
    classRegistry,
    templateRegistry,
    previewContext,
    activeClassName,
    activeClassState,
    activeBreakpoint,
    selectedNodeId,
    history,
    isDirty,
    hasUnpublishedChanges,
    saveStatus,
    lastError,
    lastSavedAt,
    lastPublishedAt,
    revisions,
    activeRevisionPreview,
    lastAiActorNotice,
    globalComponents,
    savedQueryLoops,
    visibilitySimulation,
    serverVisibilityMap,
    queryPreviewResult,
    // Computed diagnostics & derivations
    activeSlotTree,
    selectedNode,
    canUndo,
    canRedo,
    validationReport,
    fullDocumentDiagnostics,
    templateConflicts,
    resolvedActiveTemplate,
    contrastWarnings,
    wcagContrastReport,
    compiledCss,
    designSystemMarkdown,
    // Actions
    selectSlot,
    selectNode,
    setBreakpoint,
    setThemeMode,
    setActiveClass,
    setClassState,
    setPreviewContext,
    dispatch,
    undo,
    redo,
    insertElement,
    deleteElement,
    moveElement,
    updateNodeProps,
    updateNodeStyles,
    updateNodeTag,
    setThemeToken,
    createClass,
    renameClass,
    duplicateClass,
    deleteClass,
    assignClass,
    setBreakpointStyle,
    setTemplateConditions,
    createTemplate,
    deleteTemplate,
    configureQueryLoop,
    bindDynamicField,
    bindMediaAsset,
    bindNavigationMenu,
    configureVisibilityRules,
    convertNodeToComponent,
    detachComponentInstance,
    updateComponentOverrides,
    setVisibilitySimulation,
    setServerVisibilityResult,
    clearServerVisibilityResults,
    previewQuery,
    loadQueryLoops,
    saveNamedQueryLoop,
    evaluateNodeVisibility,
    loadComponents,
    saveNodeAsComponent,
    updateMasterComponent,
    deleteMasterComponent,
    rollbackMasterComponent,
    detachComponent,
    replaceSlotTree,
    applyAiLayout,
    applyRestoredDocument,
    computeDiffAgainstCurrent,
    loadRevisions,
    inspectRevision,
    previewRevision,
    clearRevisionPreview,
    restoreRevision,
    exportDocument,
    saveDraft,
    publish,
    // Helpers
    slotNames: () => Object.keys(documentTree.peek()),
  };
}
