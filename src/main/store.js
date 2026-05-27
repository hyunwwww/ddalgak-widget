'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let dataDir = null;

function setDataDir(dir) { dataDir = dir; ensureDir(dir); }
function ensureDir(dir) { try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {} }
function file(name) { return path.join(dataDir, name); }

// Reads JSON; returns { value, existed }. On corruption, backs up and resets.
function readJson(name, fallback) {
  const f = file(name);
  if (!fs.existsSync(f)) return { value: fallback, existed: false };
  try {
    return { value: JSON.parse(fs.readFileSync(f, 'utf8')), existed: true };
  } catch (_) {
    try { fs.renameSync(f, f + '.corrupt-' + Date.now()); } catch (__) {}
    return { value: fallback, existed: false };
  }
}

// Atomic write: temp file + rename so a crash mid-write cannot corrupt data.
function writeJson(name, value) {
  ensureDir(dataDir);
  const f = file(name);
  const tmp = f + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, f);
}

const MEMOS = 'memos.json';

function sanitize(m) {
  return {
    id: (typeof m.id === 'string' && m.id) ? m.id : crypto.randomUUID(),
    title: typeof m.title === 'string' ? m.title : '',
    body: typeof m.body === 'string' ? m.body : '',
    createdAt: Number.isFinite(m.createdAt) ? m.createdAt : Date.now(),
    updatedAt: Number.isFinite(m.updatedAt) ? m.updatedAt : Date.now()
  };
}

function listMemos() {
  const { value } = readJson(MEMOS, null);
  if (!Array.isArray(value)) return [];
  return value.map(sanitize);
}

// Seed a sample memo ONLY on first launch (file absent). Deleting all memos
// leaves an empty array which is respected (no reseed).
function ensureSeed() {
  const { existed } = readJson(MEMOS, null);
  if (existed) return listMemos();
  const now = Date.now();
  const seed = [{ id: crypto.randomUUID(), title: 'Sample Memo', body: 'Click here to copy', createdAt: now, updatedAt: now }];
  writeJson(MEMOS, seed);
  return seed;
}

function getMemo(id) { return listMemos().find(m => m.id === id) || null; }

function saveMemo({ id, title, body }) {
  const memos = listMemos();
  const now = Date.now();
  title = typeof title === 'string' ? title : '';
  body = typeof body === 'string' ? body : '';
  if (id) {
    const i = memos.findIndex(m => m.id === id);
    if (i >= 0) { memos[i] = { ...memos[i], title, body, updatedAt: now }; writeJson(MEMOS, memos); return memos[i]; }
  }
  const created = { id: crypto.randomUUID(), title, body, createdAt: now, updatedAt: now };
  memos.push(created);
  writeJson(MEMOS, memos);
  return created;
}

function deleteMemo(id) {
  const next = listMemos().filter(m => m.id !== id);
  writeJson(MEMOS, next);
  return next;
}

module.exports = { setDataDir, readJson, writeJson, listMemos, ensureSeed, getMemo, saveMemo, deleteMemo };
