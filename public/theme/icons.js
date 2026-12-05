// What this file does: Provides the single-source createElementNS SVG icon factory shared between Grex Theme Builder and grab current app.
// What happens if deleted: Grex Theme Builder studio panels lose deterministic currentColor SVG icons.

const SVG_NS = "http://www.w3.org/2000/svg";

const GREX_ICON_PATHS = Object.freeze({
  brand: "M12 2L3 7v10l9 5 9-5V7l-9-5zm0 2.2L18.5 7.8 12 11.4 5.5 7.8 12 4.2z",
  desktop: "M3 4h18v12H3V4zm6 16h6m-3-4v4",
  tablet: "M5 2h14v20H5V2zm7 17h.01",
  mobile: "M7 2h10v20H7V2zm5 17h.01",
  check: "M20 6L9 17l-5-5",
  warn: "M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  undo: "M9 14L4 9l5-5m-5 5h11a5 5 0 1 1 0 10h-3",
  redo: "M15 14l5-5-5-5m5 5H9a5 5 0 1 0 0 10h3",
  save: "M5 3h11l4 4v14H5V3zm3 0v6h7V3m-7 12h8",
  query: "M4 6h16M4 12h10M4 18h7m9-4l3 3-3 3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  component: "M12 2l8 4.5v11L12 22l-8-4.5v-11L12 2zm0 0v9m8-4.5L12 11 4 6.5",
  tag: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z",
  rollback: "M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5",
});

/**
 * Create an accessible, currentColor SVG icon using document.createElementNS.
 * @param {string} name
 * @param {{ doc?: Document, className?: string, label?: string }} [options]
 * @returns {SVGSVGElement}
 */
export function createGrexIcon(name, options = {}) {
  const doc = options.doc || document;
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  if (options.className) {
    svg.setAttribute("class", options.className);
  }
  if (options.label) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", options.label);
  } else {
    svg.setAttribute("aria-hidden", "true");
  }
  const path = doc.createElementNS(SVG_NS, "path");
  path.setAttribute("d", GREX_ICON_PATHS[name] || GREX_ICON_PATHS.brand);
  svg.appendChild(path);
  return svg;
}
