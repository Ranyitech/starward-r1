// STARWARD v2 — entry point for the make.fun best-space-exploration-game hand-in.
//
// The game itself is the static site in game/ (index.html plus ES modules and the
// vendored Three.js WebGPU build; it runs fully offline in a desktop browser).
// This program copies game/ and screenshots/ into the output directory and asks
// the vendored make.fun library to write dossier.json there, refusing loudly —
// with every reason listed — when the tree breaks one of the scorer's caps, so a
// local run shows exactly what a grader would refuse.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps mirror the scorer's gate: at most 4 screenshots of 256 KiB each, at
// most 993 entries and 48 MiB under game/, no game/ path over 1000 bytes, and
// the dossier's own text budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// ---- refusal reporting -------------------------------------------------------
// buildDossier stops at the first problem; a local run deserves the full list.
// The walk below mirrors the library's own rules: it counts entries and bytes
// under game/, checks path lengths and the index page, then inspects the
// screenshot files' sizes and magic bytes.

function refusalReport(dir: string, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');

  const walk = (base: string, rel: string, acc: { entries: number; bytes: number; files: { path: string; bytes: number }[] }) => {
    for (const e of readdirSync(base, { withFileTypes: true })) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
        found.push(`game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(caps.game_path_max_bytes ?? 1000)})`);
      }
      acc.entries++;
      const full = join(base, e.name);
      if (e.isDirectory()) walk(full, path, acc);
      else if (e.isFile()) {
        const bytes = lstatSync(full).size;
        acc.bytes += bytes;
        acc.files.push({ path, bytes });
      } else {
        found.push(`game/${path} is a symbolic link or special file (game/ holds plain files only)`);
      }
    }
  };

  if (!existsSync(gameDir)) {
    found.push('game/ is missing (it is the directory of static files, its index.html at its root)');
  } else {
    const acc = { entries: 0, bytes: 0, files: [] as { path: string; bytes: number }[] };
    walk(gameDir, '', acc);
    if (acc.entries > (caps.game_max_files ?? 993)) {
      found.push(`game/ has ${n(acc.entries)} files and directories (max ${n(caps.game_max_files ?? 993)})`);
    }
    if (acc.bytes > (caps.game_max_bytes ?? 50331648)) {
      const largest = [...acc.files].sort((a, b) => b.bytes - a.bytes).slice(0, 3)
        .map((f) => `game/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`game/'s files come to ${n(acc.bytes)} bytes (max ${n(caps.game_max_bytes ?? 50331648)}); the largest: ${largest.join(', ')}`);
    }
    const index = acc.files.find((f) => f.path === 'index.html');
    if (index === undefined) found.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > 1048576) found.push(`game/index.html is ${n(index.bytes)} bytes (max 1,048,576)`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > 4) found.push(`screenshots/ has ${n(shots.length)} files (max 4): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const bytes = lstatSync(path).size;
      if (bytes > 262144) found.push(`screenshots/${name} is ${n(bytes)} bytes (max 262,144)`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
