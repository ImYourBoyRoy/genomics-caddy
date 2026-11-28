#!/usr/bin/env node
/**
 * Read-only, machine-readable inventory of every curated marker assertion.
 *
 * Every assertion lands in exactly one scoring outcome, so the outcome counts always sum to the
 * assertion total. It never reads genotype data. `--json` prints the full inventory; `--out <file>`
 * writes it. The default output is a short summary plus the quarantine list.
 *
 * Outcomes (first match wins):
 *   not_matchable            the assertion defines no single-base SNP allele the engine can count
 *   no_allele_set            no forward-strand allele set, so the engine cannot orient a call
 *   quarantined_strand       A/T or C/G site whose effect-allele strand has no named basis
 *   scored_strand_verified   A/T or C/G site with a named strand basis (protein, gene strand, frequency, source)
 *   scored                   non-palindromic site with a forward-strand allele set
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(root, 'src', 'lib', 'marker-packs');
const outIndex = process.argv.indexOf('--out');
const outFile = outIndex >= 0 ? process.argv[outIndex + 1] : null;
const printJson = process.argv.includes('--json');
const COMPLEMENT = { A: 'T', C: 'G', G: 'C', T: 'A' };

const manifest = JSON.parse(fs.readFileSync(path.join(sourceDir, 'manifest.json'), 'utf8'));
const callability = JSON.parse(fs.readFileSync(path.join(sourceDir, 'callability_rules.json'), 'utf8'));
const scoringPolicies = Object.fromEntries(
  Object.entries(callability.variant_type_registry || {}).map(([type, entry]) => [type, entry?.scoring_policy ?? entry?.scoring]),
);

function isPalindromic(set) {
  const bases = new Set(set || []);
  return bases.size === 2 && ((bases.has('A') && bases.has('T')) || (bases.has('C') && bases.has('G')));
}

function forwardEffect(marker) {
  const set = marker.expected_plus_alleles;
  const allele = String(marker.effect_allele || '').trim().toUpperCase();
  if (!Array.isArray(set) || !/^[ACGT]$/.test(allele)) return null;
  if (set.includes(allele)) return allele;
  return set.includes(COMPLEMENT[allele]) ? COMPLEMENT[allele] : null;
}

const rows = [];
for (const pack of manifest.packs) {
  const data = JSON.parse(fs.readFileSync(path.join(sourceDir, `${pack.id}.json`), 'utf8'));
  for (const marker of data.markers || []) {
    const effect = String(marker.effect_allele || '').trim().toUpperCase();
    const type = String(marker.variant_type || 'snp').trim().toLowerCase();
    const matchable = /^[ACGT]$/.test(effect) && (scoringPolicies[type] === undefined || scoringPolicies[type] === 'snp_allele_count');
    const hasSet = Array.isArray(marker.expected_plus_alleles) && marker.expected_plus_alleles.length >= 2;
    const palindromic = hasSet && isPalindromic(marker.expected_plus_alleles);
    const basis = marker.effect_allele_strand_basis || null;
    let outcome;
    if (!matchable) outcome = 'not_matchable';
    else if (!hasSet) outcome = 'no_allele_set';
    else if (palindromic && !basis) outcome = 'quarantined_strand';
    else if (palindromic) outcome = 'scored_strand_verified';
    else outcome = 'scored';
    rows.push({
      pack: pack.id,
      rsid: marker.rsid,
      gene: marker.gene,
      variant_name: marker.variant_name ?? null,
      effect_allele: effect || null,
      forward_effect_allele: forwardEffect(marker),
      palindromic,
      strand_basis: basis,
      allele_orientation_verified: marker.allele_orientation_verified === true,
      orientation_source: marker.orientation_source ?? null,
      evidence_tier: marker.evidence_tier ?? null,
      effect_direction: marker.effect_direction ?? null,
      effect_magnitude: marker.effect_magnitude ?? null,
      effect_evidence_records: Array.isArray(marker.effect_evidence) ? marker.effect_evidence.length : 0,
      clinical_actionability: marker.clinical_actionability?.level ?? null,
      effect_size_stored: Array.isArray(marker.effect_evidence) && marker.effect_evidence.some((record) => record.verification_status === 'primary_source_checked' && record.estimate != null),
      source_count: Array.isArray(marker.sources) ? marker.sources.length : 0,
      clinical_confirmation_required: marker.clinical_confirmation_required === true,
      scoring_outcome: outcome,
    });
  }
}

// Cross-pack disagreement: the same rsID counted on different forward effect alleles.
const byRsid = new Map();
for (const row of rows) {
  if (!row.forward_effect_allele) continue;
  if (!byRsid.has(row.rsid)) byRsid.set(row.rsid, new Set());
  byRsid.get(row.rsid).add(row.forward_effect_allele);
}
for (const row of rows) {
  row.cross_pack_effect_allele_conflict = (byRsid.get(row.rsid)?.size ?? 0) > 1;
}

const count = (items, key) => items.reduce((acc, item) => ((acc[item[key]] = (acc[item[key]] || 0) + 1), acc), {});
const outcomes = count(rows, 'scoring_outcome');
const summary = {
  assertions: rows.length,
  unique_rsids: new Set(rows.map((row) => row.rsid)).size,
  outcomes,
  outcomes_sum: Object.values(outcomes).reduce((a, b) => a + b, 0),
  strand_basis: count(rows.filter((row) => row.strand_basis), 'strand_basis'),
  effect_size_stored: rows.filter((row) => row.effect_size_stored).length,
  cross_pack_effect_allele_conflicts: [...new Set(rows.filter((row) => row.cross_pack_effect_allele_conflict).map((row) => row.rsid))].sort(),
};
if (summary.outcomes_sum !== summary.assertions) {
  console.error('Inventory outcomes do not sum to the assertion total.');
  process.exit(1);
}

const inventory = { summary, markers: rows };
if (outFile) fs.writeFileSync(outFile, `${JSON.stringify(inventory, null, 2)}\n`);
if (printJson) {
  console.log(JSON.stringify(inventory, null, 2));
} else {
  console.log(`Marker inventory: ${summary.assertions} assertions across ${summary.unique_rsids} unique rsIDs`);
  for (const [outcome, total] of Object.entries(outcomes).sort()) console.log(`  ${outcome}: ${total}`);
  console.log(`  strand bases: ${JSON.stringify(summary.strand_basis)}`);
  console.log(`  effect size stored (source-checked effect_evidence): ${summary.effect_size_stored} of ${summary.assertions}`);
  console.log(`  clinical actionability recorded: ${rows.filter((row) => row.clinical_actionability).length} of ${summary.assertions}`);
  console.log(`  cross-pack effect-allele conflicts: ${summary.cross_pack_effect_allele_conflicts.join(', ') || 'none'}`);
  const quarantined = [...new Set(rows.filter((row) => row.scoring_outcome === 'quarantined_strand').map((row) => `${row.rsid} (${row.gene})`))];
  console.log(`  quarantined (strand unverified): ${quarantined.join(', ') || 'none'}`);
}
