#!/usr/bin/env node
/**
 * Rebuilds and packs vendored tarballs for @en-reve/* and music-notes into vendor/.
 *
 * Usage:
 *   node scripts/pack-vendor.mjs
 *   node scripts/pack-vendor.mjs --keep-temp
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const vendorDir = join(repoRoot, 'vendor');
const buildRoot = join(tmpdir(), 'sakiko-vendor-build');
const keepTemp = process.argv.includes('--keep-temp');

const enRevePackages = ['tokens', 'styles', 'primitives', 'elements', 'ssr'];

function run(cmd, args, cwd) {
  console.log(`\n> (${cwd}) ${cmd} ${args.join(' ')}`);
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
}

rmSync(buildRoot, { recursive: true, force: true });
mkdirSync(buildRoot, { recursive: true });
mkdirSync(vendorDir, { recursive: true });

try {
  const enReveDir = join(buildRoot, 'en-reve');
  const musicNotesDir = join(buildRoot, 'music-notes');

  run('gh', ['repo', 'clone', 'Westbrook/en-reve', enReveDir, '--', '--depth', '1'], buildRoot);
  run(
    'gh',
    ['repo', 'clone', 'Westbrook/music-notes', musicNotesDir, '--', '--depth', '1'],
    buildRoot,
  );

  // Build @en-reve/* in topological dependency order
  run('npm', ['install', '--no-audit', '--no-fund'], enReveDir);
  for (const pkg of enRevePackages) {
    run('npm', ['run', 'build', '-w', `@en-reve/${pkg}`], enReveDir);
  }

  // Pack the 5 @en-reve/* tarballs into vendor/
  for (const pkg of enRevePackages) {
    run(
      'npm',
      ['pack', '--pack-destination', vendorDir, join(enReveDir, 'packages', pkg)],
      enReveDir,
    );
  }

  // Build and pack music-notes (depends on sibling ../en-reve/packages/* for devDependencies)
  run('npm', ['install', '--no-audit', '--no-fund'], musicNotesDir);
  run('npm', ['run', 'build:lib'], musicNotesDir);
  run('npm', ['pack', '--pack-destination', vendorDir], musicNotesDir);

  console.log(`\nPacked 6 vendor tarballs into ${vendorDir}`);
} finally {
  if (!keepTemp) {
    rmSync(buildRoot, { recursive: true, force: true });
  }
}
