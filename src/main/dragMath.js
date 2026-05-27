'use strict';
// Pure geometry for move/resize. Kept dependency-free so it can be unit-tested
// without Electron. `dx`/`dy` are deltas of the REAL OS cursor since the drag
// started; because they come from the absolute cursor position they can never
// feed back into themselves (the cause of the "grows infinitely" bug).
function applyDrag(mode, dx, dy, sb, wa, minW) {
  if (mode === 'move') {
    return { x: sb.x + dx, y: sb.y + dy, width: sb.width, height: sb.height };
  }
  const maxW = wa.width;
  if (mode === 'resize-right') {
    // Left edge fixed; width follows the cursor, bounded by [minW, maxW].
    const w = Math.min(Math.max(sb.width + dx, minW), maxW);
    return { x: sb.x, y: sb.y, width: w, height: sb.height };
  }
  // resize-left: right edge fixed; width grows leftward, bounded by [minW, maxW].
  const right = sb.x + sb.width;
  const w = Math.min(Math.max(sb.width - dx, minW), maxW);
  return { x: right - w, y: sb.y, width: w, height: sb.height };
}

module.exports = { applyDrag };
