'use strict';
const DEFAULT = { width: 760, height: 160 }; // height reduced to ~2/3 of the original 240
// Bump when the default layout changes so old saved sizes get migrated once.
const LAYOUT_VERSION = 2;

// Returns the bounds if they are at least partly visible on some display,
// otherwise null (so the caller falls back to a centered default). Guards
// against monitors being unplugged / resolution changes between sessions.
function validate(bounds, displays) {
  if (!bounds ||
      !Number.isFinite(bounds.x) || !Number.isFinite(bounds.y) ||
      !Number.isFinite(bounds.width) || !Number.isFinite(bounds.height) ||
      bounds.width <= 0 || bounds.height <= 0) {
    return null;
  }
  const visible = displays.some(d => {
    const wa = d.workArea;
    const ix = Math.max(bounds.x, wa.x);
    const iy = Math.max(bounds.y, wa.y);
    const ix2 = Math.min(bounds.x + bounds.width, wa.x + wa.width);
    const iy2 = Math.min(bounds.y + bounds.height, wa.y + wa.height);
    return (ix2 - ix) > 60 && (iy2 - iy) > 40;
  });
  return visible ? bounds : null;
}

module.exports = { DEFAULT, LAYOUT_VERSION, validate };
