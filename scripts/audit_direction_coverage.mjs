#!/usr/bin/env node
/**
 * Report-only coverage of "which way does this marker push the body, and is that stated?" across the curated packs.
 *
 * Why it exists: a card that says "this gene is associated with metabolism" is not useful. It has to say whether the
 * variant raises or lowers something. This script counts, for every marker a report can actually score, how that
 * direction is recorded, and lists the ones that only carry a generic tag. It is a worklist for the people writing pack
 * content, not a gate: it never fails the build (use --max-generic to opt in to a ratchet). It never reads genotype data.
 *
 * Statuses, strongest first (first match wins), for markers the engine can score (inventory outcome scored or
 * scored_strand_verified):
 *   quantified          a source-checked effect_evidence record with an estimate (which way, how much, in whom)
 *   structured          report_copy.direction is a real direction (higher, lower, reduced, increased, sensitivity, risk,
 *                       protective, trait), authored by a curator, not inferred from prose
 *   explicit_unresolved the pack says the direction is unresolved/context-dependent (honest, but not directional)
 *   prose_direction     the interpretation contains a specific change word (higher, lower, reduced, faster, ...).
 *                       This is a KEYWORD CHECK: it does not verify the direction is correct or that it names what changes.
 *   guardrail           effect_direction is no_claim or not_applicable on purpose
 *   categorical_trait   a trait-tagged marker whose text maps the allele to a named category (blood-group antigen, hair
 *                       shape, chronotype). Such a marker has no "up or down"; naming the category is the direction.
 *   generic             none of the above: only a risk/protective/trait tag or vague "associated with" wording
 *
 * Usage: node scripts/audit_direction_coverage.mjs [--list <pack|all>] [--json] [--out <file>] [--max-generic <n>]
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyDirection } from './lib/directionCoverage.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(root, 'src', 'lib', 'marker-packs');

const args = process.argv.slice(2);
const flagValue = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};
const listPack = flagValue('--list');
const outFile = flagValue('--out');
const printJson = args.includes('--json');
const maxGenericRaw = flagValue('--max-generic');
const maxGeneric = maxGenericRaw === null ? null : Number(maxGenericRaw);

const SCORED = new Set(['scored', 'scored_strand_verified']);

function loadInventory() {
  const output = execFileSync(process.execPath, [path.join(root, 'scripts', 'audit_marker_inventory.mjs'), '--json'], {
    maxBuffer: 256 * 1024 * 1024,
    encoding: 'utf8',
  });
  return JSON.parse(output).markers;
}

function run() {
  const manifest = JSON.parse(fs.readFileSync(path.join(sourceDir, 'manifest.json'), 'utf8'));
  const inventory = loadInventory();
  const rows = [];
  let cursor = 0;
  for (const pack of manifest.packs) {
    const data = JSON.parse(fs.readFileSync(path.join(sourceDir, `${pack.id}.json`), 'utf8'));
    for (const marker of data.markers || []) {
      const entry = inventory[cursor++];
      if (!entry || entry.pack !== pack.id || entry.rsid !== marker.rsid) {
        throw new Error(`Marker inventory is out of step with ${pack.id}.json near ${marker.rsid}; rerun after the packs settle.`);
      }
      const scored = SCORED.has(entry.scoring_outcome);
      rows.push({
        pack: pack.id,
        rsid: marker.rsid,
        gene: marker.gene,
        scored,
        status: scored ? classifyDirection(marker) : 'not_scored',
        effect_direction: marker.effect_direction ?? null,
        interpretation: String(marker.interpretation ?? ''),
      });
    }
  }
  if (inventory.length !== rows.length) throw new Error('Marker inventory and pack files have different marker counts.');
  return rows;
}

const ORDER = ['quantified', 'structured', 'explicit_unresolved', 'prose_direction', 'categorical_trait', 'guardrail', 'generic'];

function summarize(rows) {
  const scored = rows.filter((row) => row.scored);
  const count = (items) => ORDER.reduce((acc, status) => ({ ...acc, [status]: items.filter((row) => row.status === status).length }), {});
  const perPack = {};
  for (const row of scored) (perPack[row.pack] ||= []).push(row);
  return {
    assertions: rows.length,
    scored: scored.length,
    not_scored: rows.length - scored.length,
    statuses: count(scored),
    packs: Object.fromEntries(Object.entries(perPack).map(([pack, items]) => [pack, { scored: items.length, ...count(items) }])),
  };
}

const rows = run();
const summary = summarize(rows);

if (outFile) fs.writeFileSync(outFile, `${JSON.stringify({ summary, markers: rows.filter((row) => row.scored) }, null, 2)}\n`);

if (printJson) {
  console.log(JSON.stringify({ summary, markers: rows.filter((row) => row.scored) }, null, 2));
} else {
  const { statuses, scored } = summary;
  const percent = (n) => (scored ? `${((n / scored) * 100).toFixed(0)}%` : '0%');
  console.log(`Direction coverage: ${scored} scoreable markers of ${summary.assertions} assertions (${summary.not_scored} cannot be scored from a consumer file)`);
  for (const status of ORDER) console.log(`  ${status.padEnd(20)} ${String(statuses[status]).padStart(4)}  ${percent(statuses[status])}`);
  console.log('  prose_direction is a keyword check only: it does not verify the direction is right or that it names what changes.');
  const worst = Object.entries(summary.packs)
    .filter(([, value]) => value.generic > 0)
    .sort((a, b) => b[1].generic - a[1].generic);
  const genericRows = rows.filter((row) => row.status === 'generic');
  const byTag = genericRows.reduce((acc, row) => ({ ...acc, [row.effect_direction]: (acc[row.effect_direction] || 0) + 1 }), {});
  console.log(`  generic by tag: ${JSON.stringify(byTag)}`);
  console.log(`Packs with generic-only markers (${worst.length}):`);
  for (const [pack, value] of worst) console.log(`  ${pack.padEnd(36)} ${String(value.generic).padStart(3)} generic of ${value.scored} scoreable`);
  if (listPack) {
    const wanted = rows.filter((row) => row.status === 'generic' && (listPack === 'all' || row.pack === listPack));
    console.log(`\nGeneric-only markers${listPack === 'all' ? '' : ` in ${listPack}`} (${wanted.length}): rsID, gene, tag, interpretation start`);
    for (const row of wanted) console.log(`  ${row.pack}\t${row.rsid}\t${row.gene}\t${row.effect_direction}\t${row.interpretation.replace(/\s+/g, ' ').slice(0, 110)}`);
  } else {
    console.log('Use --list <pack|all> to print the generic-only markers.');
  }
}

if (maxGeneric !== null && Number.isFinite(maxGeneric) && summary.statuses.generic > maxGeneric) {
  console.error(`Generic-only markers (${summary.statuses.generic}) exceed the allowed ${maxGeneric}.`);
  process.exit(1);
}
