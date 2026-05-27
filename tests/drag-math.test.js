// Pure unit tests for the move/resize geometry — no Electron needed.
// Run: node tests/drag-math.test.js
const assert = require('assert');
const { applyDrag } = require('../src/main/dragMath');

const MIN_W = 260;
const wa = { x: 0, y: 0, width: 1920, height: 1080 };
const sb = { x: 500, y: 300, width: 760, height: 160 };
let n = 0;
const ok = (name, cond) => { n++; console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) process.exitCode = 1; };

// move: only position changes, size preserved
let r = applyDrag('move', 50, -30, sb, wa, MIN_W);
ok('move shifts x/y, keeps size', r.x === 550 && r.y === 270 && r.width === 760 && r.height === 160);

// resize-right: left edge fixed, width grows with +dx
r = applyDrag('resize-right', 100, 0, sb, wa, MIN_W);
ok('resize-right: left fixed, width +100', r.x === 500 && r.width === 860);

// resize-right: clamps to min width, never negative/runaway
r = applyDrag('resize-right', -100000, 0, sb, wa, MIN_W);
ok('resize-right: clamps to MIN_W', r.width === MIN_W && r.x === 500);

// resize-right: clamps to max (display width) — no infinite growth
r = applyDrag('resize-right', 100000, 0, sb, wa, MIN_W);
ok('resize-right: clamps to maxW (no runaway)', r.width === wa.width);

// resize-left: right edge fixed, width grows when dragging left (dx negative)
r = applyDrag('resize-left', -100, 0, sb, wa, MIN_W);
ok('resize-left: right edge fixed, width +100', (r.x + r.width) === (sb.x + sb.width) && r.width === 860 && r.x === 400);

// resize-left: clamps to min width with right edge fixed
r = applyDrag('resize-left', 100000, 0, sb, wa, MIN_W);
ok('resize-left: clamps to MIN_W, right edge fixed', r.width === MIN_W && (r.x + r.width) === (sb.x + sb.width));

// idempotency / boundedness: repeated application with the SAME absolute delta
// yields the SAME result (this is what makes feedback impossible).
const a = applyDrag('resize-right', 200, 0, sb, wa, MIN_W);
const b = applyDrag('resize-right', 200, 0, sb, wa, MIN_W);
ok('same delta -> same bounds (no feedback growth)', a.width === b.width && a.x === b.x);

console.log('\n' + n + ' assertions run');
