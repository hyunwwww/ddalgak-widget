'use strict';
const { app, BrowserWindow, ipcMain, clipboard, screen, Tray, Menu, nativeImage, dialog } = require('electron');
const path = require('path');
const store = require('./store');
const windowState = require('./windowState');
const dragMath = require('./dragMath');

const MIN_W = 260, MIN_H = 110;
const POPUP_W = 420, POPUP_H = 480;
const ICON_PATH = path.join(__dirname, '..', '..', 'build', 'icon.png');

let widget = null;
let popup = null;
let tray = null;
let saveTimer = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => { showWidget(); });

  app.whenReady().then(() => {
    store.setDataDir(app.getPath('userData'));
    store.ensureSeed();
    createWidget();
    createTray();
  });

  // Frameless tray app: keep the process alive when the widget is hidden/closed.
  app.on('window-all-closed', () => { /* quit only via tray/menu */ });
  app.on('before-quit', () => { flushState(); });
}

function showWidget() {
  if (!widget || widget.isDestroyed()) { createWidget(); return; }
  if (widget.isMinimized()) widget.restore();
  sendToBack(); // bring it back into view without forcing it on top
}

// Desktop-widget z-order: show without activating so it stays behind other apps.
function sendToBack() {
  if (!widget || widget.isDestroyed()) return;
  widget.setAlwaysOnTop(false);
  widget.showInactive();
}

function clampBounds(b) {
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const disp = screen.getDisplayNearestPoint({ x: Math.round(cx), y: Math.round(cy) }) || screen.getPrimaryDisplay();
  const wa = disp.workArea;
  const width = Math.round(Math.min(Math.max(b.width, MIN_W), wa.width));
  const height = Math.round(Math.min(Math.max(b.height, MIN_H), wa.height));
  const minVisX = 80, minVisY = 40;
  let x = Math.round(b.x), y = Math.round(b.y);
  x = Math.min(Math.max(x, wa.x - (width - minVisX)), wa.x + wa.width - minVisX);
  y = Math.min(Math.max(y, wa.y), wa.y + wa.height - minVisY);
  return { x, y, width, height };
}

// ---- Move / resize driven by the REAL OS cursor (screen.getCursorScreenPoint),
// not DOM event coordinates. This is immune to the feedback loop where moving a
// transparent window changes the cursor's window-relative coordinates and fires
// another move -> the "grows infinitely on header click" bug. ----
let drag = null;
function stopDrag() {
  if (drag) { clearInterval(drag.timer); drag = null; flushState(); }
}
function startDrag(mode) {
  if (!widget || widget.isDestroyed()) return;
  stopDrag();
  const startCursor = screen.getCursorScreenPoint();
  const startBounds = widget.getBounds();
  const wa = (screen.getDisplayMatching(startBounds) || screen.getPrimaryDisplay()).workArea;
  let ticks = 0;
  const timer = setInterval(() => {
    if (!widget || widget.isDestroyed()) { stopDrag(); return; }
    if (++ticks > 60 * 30) { stopDrag(); return; } // 30s safety cap against a stuck drag
    const c = screen.getCursorScreenPoint();
    const next = dragMath.applyDrag(mode, c.x - startCursor.x, c.y - startCursor.y, startBounds, wa, MIN_W);
    widget.setBounds(clampBounds(next));
  }, 16);
  drag = { timer };
}

function createWidget() {
  const { value: saved } = store.readJson('state.json', null);
  let bounds = windowState.validate(saved, screen.getAllDisplays());
  if (!bounds) {
    const wa = screen.getPrimaryDisplay().workArea;
    bounds = {
      width: windowState.DEFAULT.width,
      height: windowState.DEFAULT.height,
      x: Math.round(wa.x + (wa.width - windowState.DEFAULT.width) / 2),
      y: Math.round(wa.y + 80)
    };
  } else {
    // Migration: if the saved layout predates the current LAYOUT_VERSION, apply the
    // new default size (keeping the saved position) so size changes like the 2/3
    // height take effect even though state.json persists across installs.
    if (!saved || saved.v !== windowState.LAYOUT_VERSION) {
      bounds = { x: bounds.x, y: bounds.y, width: windowState.DEFAULT.width, height: windowState.DEFAULT.height };
    }
    bounds = clampBounds(bounds);
  }

  widget = new BrowserWindow({
    x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height,
    minWidth: MIN_W, minHeight: MIN_H,
    frame: false, transparent: true, resizable: false,
    maximizable: false, fullscreenable: false, skipTaskbar: true,
    // Desktop-style widget: NOT always-on-top and starts in the background
    // (shown inactive), but focusable so clicking it raises it to the front.
    alwaysOnTop: false, focusable: true, show: false,
    backgroundColor: '#00000000', hasShadow: false,
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: false
    }
  });
  widget.loadFile(path.join(__dirname, '..', 'renderer', 'widget.html'));
  widget.once('ready-to-show', () => sendToBack());
  widget.on('move', scheduleSaveState);
  widget.on('resize', scheduleSaveState);
  widget.on('closed', () => { stopDrag(); widget = null; });
}

function createTray() {
  let img = nativeImage.createFromPath(ICON_PATH);
  if (img.isEmpty()) img = nativeImage.createEmpty();
  else img = img.resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('Ddalgak Widget');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show Widget', click: () => showWidget() },
    { label: 'New Memo', click: () => { showWidget(); openPopup(null); } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]));
  tray.on('double-click', () => showWidget());
}

// Computes where the settings popup should open: directly BELOW the anchor (the
// clicked card, or the N button). Flips above if it would overflow the display
// bottom, and clamps horizontally so it stays on-screen.
function popupPosition(anchor) {
  if (!anchor) return null;
  const disp = screen.getDisplayNearestPoint({
    x: Math.round(anchor.x + (anchor.width || 0) / 2),
    y: Math.round(anchor.y)
  }) || screen.getPrimaryDisplay();
  const wa = disp.workArea;
  let x = Math.round(anchor.x);
  let y = Math.round(anchor.y + (anchor.height || 0) + 6); // attach just below the card
  if (y + POPUP_H > wa.y + wa.height) y = Math.round(anchor.y - POPUP_H - 6); // flip above
  x = Math.min(Math.max(x, wa.x + 4), wa.x + wa.width - POPUP_W - 4);
  y = Math.min(Math.max(y, wa.y + 4), wa.y + wa.height - POPUP_H - 4);
  return { x, y };
}

function openPopup(id, anchor) {
  const pos = popupPosition(anchor);
  if (popup && !popup.isDestroyed()) {
    popup.__memoId = id || null;
    if (pos) popup.setPosition(pos.x, pos.y);
    popup.focus();
    popup.webContents.send('popup:set', id || null);
    return;
  }
  popup = new BrowserWindow({
    width: POPUP_W, height: POPUP_H,
    ...(pos ? { x: pos.x, y: pos.y } : {}),
    frame: false, transparent: true, resizable: false,
    // The popup stays focusable + on top so it is usable even though the widget
    // itself lives behind other windows.
    alwaysOnTop: true, backgroundColor: '#00000000', hasShadow: false,
    icon: ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'popupPreload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: false
    }
  });
  popup.__memoId = id || null;
  popup.loadFile(path.join(__dirname, '..', 'renderer', 'popup.html'));
  popup.on('closed', () => { popup = null; });
}

function broadcastChanged() {
  if (widget && !widget.isDestroyed()) widget.webContents.send('memos:changed');
}

function scheduleSaveState() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushState, 400);
}
function flushState() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  if (widget && !widget.isDestroyed()) {
    try { store.writeJson('state.json', { ...widget.getBounds(), v: windowState.LAYOUT_VERSION }); } catch (_) {}
  }
}

// ---- IPC: window ----
ipcMain.handle('win:getBounds', () => (widget && !widget.isDestroyed()) ? widget.getBounds() : null);
ipcMain.on('win:setBounds', (e, partial) => {
  if (!widget || widget.isDestroyed()) return;
  const next = clampBounds({ ...widget.getBounds(), ...partial });
  widget.setBounds(next);
  scheduleSaveState();
});
ipcMain.on('drag:start', (e, mode) => startDrag(mode));
ipcMain.on('drag:end', () => stopDrag());
ipcMain.on('win:close', () => {
  if (popup && !popup.isDestroyed()) popup.close();
  if (widget && !widget.isDestroyed()) widget.hide();
});
ipcMain.on('app:quit', () => app.quit());

// ---- IPC: memos ----
ipcMain.handle('memos:list', () => store.listMemos());
ipcMain.handle('memos:get', (e, id) => store.getMemo(id));
ipcMain.handle('memos:save', (e, data) => { const m = store.saveMemo(data || {}); broadcastChanged(); return m; });
ipcMain.handle('memos:delete', (e, id) => { const r = store.deleteMemo(id); broadcastChanged(); return r; });

// ---- IPC: clipboard (always copies the FULL stored body, not just visible text) ----
ipcMain.handle('clipboard:copy', (e, id) => {
  const m = store.getMemo(id);
  if (!m) return { ok: false, reason: 'not-found' };
  if (!m.body || m.body.length === 0) return { ok: false, reason: 'empty' };
  try { clipboard.writeText(m.body); return { ok: true, length: m.body.length }; }
  catch (err) { return { ok: false, reason: 'clipboard', message: String(err) }; }
});

// ---- IPC: popup ----
ipcMain.on('popup:open', (e, payload) => {
  payload = payload || {};
  openPopup(payload.id || null, payload.anchor || null);
});
ipcMain.handle('popup:getId', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  return w ? (w.__memoId || null) : null;
});
ipcMain.on('popup:close', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && !w.isDestroyed()) w.close(); });
ipcMain.handle('popup:confirmDelete', async (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  const res = await dialog.showMessageBox(w, {
    type: 'warning', buttons: ['Delete', 'Cancel'], defaultId: 1, cancelId: 1,
    noLink: true, message: 'Delete this memo?', detail: 'This action cannot be undone.'
  });
  return res.response === 0;
});
