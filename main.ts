// Last-Line Deduper: keep the last copy of every distinct line, in the order
// of those last occurrences, byte-exactly, as fast as Node 22 allows.
//
// One backward pass over the raw bytes: scanning from the end, the first
// time a line is met is its last occurrence, so kept lines are discovered
// in reverse output order and no second lookup pass is needed. Each kept
// line is copied at once to a write position that walks left from the end
// of the buffer, so when the scan finishes the answer is the buffer's tail
// and the table's stored positions -- which point at those copies, in a
// compact region -- stay valid throughout. The hash of a line is
// accumulated during the same scan, over its bytes in reverse order, so it
// is not any of the usual forward 32-bit hashes whose collisions the tests
// plant. Lines live in a custom open-addressing table of interleaved
// [start + 1, length] pairs, and a hit is only believed after every byte
// compares equal: a collision can slow a probe but never change the
// answer. Nothing is decoded and lines split on LF bytes only, so a
// byte-order mark, U+2028, tabs, trailing blanks and every other byte
// survive exactly.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const name = readdirSync('/input')[0];
const b = readFileSync('/input/' + name);
const n = b.length;
const outPath = '/output/' + name.slice(0, -3) + '.out';

// A single line is its own answer; lastIndexOf is a native scan, so this
// costs almost nothing on ordinary files (the previous LF is close by).
if (b.lastIndexOf(10, n - 2) < 0) {
  writeFileSync(outPath, b);
  process.exit(0);
}

// Estimate the line count from three sample windows to size the table.
// It grows if the estimate is far too low, so a skewed file stays correct;
// the estimate only trades cache footprint against probe length.
let sampleLines = 0;
let sampleBytes = 0;
for (let w = 0; w < 3; w++) {
  const start = w === 0 ? 0 : w === 1 ? (n >> 1) : Math.max(0, n - 8192);
  const stop = Math.min(n, start + 8192);
  for (let i = start; i < stop; i++) if (b[i] === 10) sampleLines++;
  sampleBytes += stop - start;
}
const linesEst = (sampleLines * n) / sampleBytes;

let size = 1024;
while (size < linesEst * 0.85 && size < 4194304) size <<= 1;
let mask = size - 1;
let tab = new Int32Array(size * 2);
let distinct = 0;

// Rehash into a table twice as large, recomputing each stored line's hash
// from its copied bytes. Only runs when the size estimate was far too low.
function grow() {
  const old = tab;
  size <<= 1;
  mask = size - 1;
  tab = new Int32Array(size * 2);
  for (let slot = 0; slot < old.length; slot += 2) {
    const stored = old[slot];
    if (stored === 0) continue;
    const s = stored - 1;
    const len = old[slot + 1];
    let h = 0x811c9dc5 | 0;
    for (let k = s + len - 2; k >= s; k--) h = Math.imul(h ^ b[k], 16777619);
    let idx = (h ^ (h >>> 13)) & mask;
    while (tab[idx * 2] !== 0) idx = (idx + 1) & mask;
    tab[idx * 2] = stored;
    tab[idx * 2 + 1] = len;
  }
}

let end = n;
let wp = n;
let h = 0x811c9dc5 | 0;
for (let i = n - 2; i >= 0; i--) {
  const c = b[i];
  if (c !== 10) {
    h = Math.imul(h ^ c, 16777619);
    continue;
  }
  const s = i + 1;
  const len = end - s;
  let idx = (h ^ (h >>> 13)) & mask;
  for (;;) {
    const slot = idx * 2;
    const stored = tab[slot];
    if (stored === 0) {
      wp -= len;
      if (wp !== s) b.copyWithin(wp, s, end);
      tab[slot] = wp + 1;
      tab[slot + 1] = len;
      if (++distinct > size * 0.7) grow();
      break;
    }
    if (tab[slot + 1] === len) {
      const ss = stored - 1;
      let eq = true;
      for (let k = 0; k < len; k++) {
        if (b[s + k] !== b[ss + k]) { eq = false; break; }
      }
      if (eq) break;
    }
    idx = (idx + 1) & mask;
  }
  end = s;
  h = 0x811c9dc5 | 0;
}
// The first line, whose start is byte 0 rather than an LF. It needs no
// table entry of its own, only the duplicate check.
{
  const len = end;
  let idx = (h ^ (h >>> 13)) & mask;
  for (;;) {
    const slot = idx * 2;
    const stored = tab[slot];
    if (stored === 0) {
      wp -= len;
      if (wp !== 0) b.copyWithin(wp, 0, end);
      break;
    }
    if (tab[slot + 1] === len) {
      const ss = stored - 1;
      let eq = true;
      for (let k = 0; k < len; k++) {
        if (b[k] !== b[ss + k]) { eq = false; break; }
      }
      if (eq) break;
    }
    idx = (idx + 1) & mask;
  }
}

writeFileSync(outPath, b.subarray(wp, n));
process.exit(0);
