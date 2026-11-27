#!/usr/bin/env bun
/**
 * DenoWeave DWL Formatter CLI
 *
 * Usage:
 *   bun run fmt:dwl               # formats all *.dwl files in the project
 *   bun run fmt:dwl:check         # exits with code 1 if any file would change
 *   bun run fmt:dwl path/to/file  # formats a specific file
 */

import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';
import { format } from '@denoweave/formatter/fmt.ts';

const args = Bun.argv.slice(2);
const checkMode = args.includes('--check');
const explicitFiles = args.filter((a) => !a.startsWith('--'));

async function processFile(path: string): Promise<boolean> {
  const original = await readFile(path, 'utf8');
  const formatted = format(original);

  if (original === formatted) return false; // no change

  if (checkMode) {
    console.log(`Would format: ${path}`);
    return true;
  }

  await writeFile(path, formatted, 'utf8');
  console.log(`Formatted: ${path}`);
  return true;
}

let changed = 0;
let total = 0;

if (explicitFiles.length > 0) {
  for (const file of explicitFiles) {
    total++;
    if (await processFile(file)) changed++;
  }
} else {
  const glob = new Bun.Glob('**/*.dwl');
  for await (const file of glob.scan('.')) {
    if (file.includes('node_modules/') || file.startsWith('.git/')) continue;
    total++;
    if (await processFile(file)) changed++;
  }
}

if (checkMode && changed > 0) {
  console.error(`\n${changed} file(s) would be reformatted.`);
  process.exit(1);
}

console.log(
  `\nChecked ${total} file(s)${
    changed > 0 ? `, formatted ${changed}` : ', no changes'
  }.`,
);
