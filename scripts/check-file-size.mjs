#!/usr/bin/env node
// Fails when a source file grows past its line limit, so large files are split before they land.
// Split by responsibility: a component per panel or field family, pure helpers in their own module.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOTS = ['projects/vant-flow/src', 'projects/vant-mcp/src'];
const SOURCE_LIMIT = 500;
const SPEC_LIMIT = 800;
const CHECKED = /\.(ts|mjs|html|css|scss)$/;
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'generated']);

function* files(dir) {
  // Links are skipped: they point at files checked elsewhere (or nowhere).
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRS.has(entry.name)) yield* files(path);
    } else if (entry.isFile() && CHECKED.test(entry.name)) {
      yield path;
    }
  }
}

const oversized = [];
for (const root of ROOTS) {
  for (const path of files(root)) {
    const lines = readFileSync(path, 'utf8').split('\n').length;
    const limit = /\.(spec|test)\.[a-z]+$/.test(path) ? SPEC_LIMIT : SOURCE_LIMIT;
    if (lines > limit) oversized.push(`${relative(process.cwd(), path)}: ${lines} lines (limit ${limit})`);
  }
}

if (oversized.length) {
  console.error('Files over the line limit. Split them by responsibility:\n  ' + oversized.join('\n  '));
  process.exit(1);
}
console.log(`File sizes OK (source ≤ ${SOURCE_LIMIT}, specs ≤ ${SPEC_LIMIT} lines).`);
