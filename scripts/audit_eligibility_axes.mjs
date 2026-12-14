#!/usr/bin/env node
/**
 * Report-only four-axis eligibility audit across the curated marker packs (decision D1, 2026-12-14).
 *
 * For every assertion it derives evidence tier, assay validity (for a consumer array), output class and actionability
 * from fields the packs already carry (scripts/lib/eligibilityAxes.mjs), then lists the rows where those axes disagree
 * with the authored fields. It is a worklist for curators, not a gate: it never edits a pack, never changes what the app
 * displays, and exits 0 unless --max-disagreements is given and exceeded. It never reads genotype data.
 *
 * Usage: node scripts/audit_eligibility_axes.mjs [--list <kind|all>] [--json] [--out <file>] [--max-disagreements <n>]
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ASSAY_VALIDITY,
  DISAGREEMENTS,
  EVIDENCE_TIERS,
  OUTPUT_CLASSES,
  classifyEligibility,
  disagreementsFor,
  indexClaimsByMarker,
  policyTierIndex,
} from './lib/eligibilityAxes.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(root, 'src', 'lib', 'marker-packs');
const claimsFile = path.join(root, 'research', 'evidence', 'claims.jsonl');

function loadClaims() {
  if (!fs.existsSync(claimsFile)) return [];
  const claims = [];
  fs.readFileSync(claimsFile, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (!line.trim()) return;
      try {
        claims.push(JSON.parse(line));
      } catch (error) {
        throw new Error(`research/evidence/claims.jsonl:${index + 1}: invalid JSON (${error.message})`);
      }
    });
  return claims;
}

const args = process.argv.slice(2);
const flagValue = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};
const listKind = flagValue('--list');
const outFile = flagValue('--out');
const printJson = args.includes('--json');
const maxRaw = flagValue('--max-disagreements');
const maxDisagreements = maxRaw === null ? null : Number(maxRaw);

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
  const policyTiers = policyTierIndex(JSON.parse(fs.readFileSync(path.join(sourceDir, 'evidence_policy.json'), 'utf8')));
  const claims = loadClaims();
  const claimsByMarker = indexClaimsByMarker(claims);
  const rows = [];
  let cursor = 0;
  for (const pack of manifest.packs) {
    const data = JSON.parse(fs.readFileSync(path.join(sourceDir, `${pack.id}.json`), 'utf8'));
    for (const marker of data.markers || []) {
      const entry = inventory[cursor++];
      if (!entry || entry.pack !== pack.id || entry.rsid !== marker.rsid) {
        throw new Error(`Marker inventory is out of step with ${pack.id}.json near ${marker.rsid}; rerun after the packs settle.`);
      }
      const axes = classifyEligibility(marker, { packId: pack.id, scoringOutcome: entry.scoring_outcome });
      const registryClaims = claimsByMarker.get(marker.rsid) || [];
      rows.push({
        pack: pack.id,
        rsid: marker.rsid,
        gene: marker.gene ?? null,
        evidence_tier_label: marker.evidence_tier ?? null,
        evidence_tier_policy: policyTiers.get(marker.evidence_tier) ?? null,
        variant_type: marker.variant_type ?? null,
        ...axes,
        registry_claims: registryClaims.map((claim) => claim.id),
        disagreements: disagreementsFor(marker, axes, policyTiers, registryClaims),
      });
    }
  }
  if (inventory.length !== rows.length) throw new Error('Marker inventory and pack files have different marker counts.');
  const packRsids = new Set(rows.map((row) => row.rsid));
  const registryOnlyMarkers = [...claimsByMarker.keys()].filter((rsid) => !packRsids.has(rsid)).sort();
  return { rows, registryOnlyMarkers };
}

const tally = (rows, key, order) => {
  const counts = Object.fromEntries(order.map((value) => [value, 0]));
  for (const row of rows) counts[row[key]] = (counts[row[key]] || 0) + 1;
  return counts;
};

function summarize(rows, registryOnlyMarkers) {
  const disagreementCounts = Object.fromEntries(Object.keys(DISAGREEMENTS).map((kind) => [kind, 0]));
  for (const row of rows) for (const kind of row.disagreements) disagreementCounts[kind] += 1;
  const crossTab = {};
  for (const row of rows) {
    crossTab[row.evidence_tier] ||= {};
    crossTab[row.evidence_tier][row.assay_validity] = (crossTab[row.evidence_tier][row.assay_validity] || 0) + 1;
  }
  return {
    assertions: rows.length,
    evidence_tier: tally(rows, 'evidence_tier', EVIDENCE_TIERS),
    assay_validity: tally(rows, 'assay_validity', ASSAY_VALIDITY),
    output_class: tally(rows, 'output_class', OUTPUT_CLASSES),
    actionability: tally(rows, 'actionability', []),
    tier_label_resolution: tally(
      rows.map((row) => ({
        resolution:
          row.evidence_tier_policy === null ? 'undefined' : row.evidence_tier_policy === row.evidence_tier_label ? 'canonical' : 'alias',
      })),
      'resolution',
      ['canonical', 'alias', 'undefined'],
    ),
    evidence_by_assay: crossTab,
    registry_linked: Object.fromEntries(
      EVIDENCE_TIERS.map((tier) => [tier, rows.filter((row) => row.evidence_tier === tier && row.registry_claims.length).length]),
    ),
    registry_only_markers: registryOnlyMarkers,
    rows_with_disagreements: rows.filter((row) => row.disagreements.length).length,
    disagreements: disagreementCounts,
  };
}

const { rows, registryOnlyMarkers } = run();
const summary = summarize(rows, registryOnlyMarkers);
const payload = { summary, markers: rows };

if (outFile) fs.writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`);

if (printJson) {
  console.log(JSON.stringify(payload, null, 2));
} else {
  const line = (label, counts) => {
    console.log(label);
    for (const [key, value] of Object.entries(counts)) if (value) console.log(`  ${key.padEnd(36)} ${String(value).padStart(5)}`);
  };
  console.log(`Eligibility axes: ${summary.assertions} assertions (derived only; packs and display unchanged; Tier 4 comes only from registered models)`);
  line('Evidence tier', summary.evidence_tier);
  line('Assay validity for a consumer array', summary.assay_validity);
  line('Output class', summary.output_class);
  line('Actionability (as authored)', summary.actionability);
  line('Tier label in evidence_policy.json (canonical tier, same-band alias, or undefined)', summary.tier_label_resolution);
  line('Assertions sharing an rsID with research-registry claims (rsID overlap, not a per-assertion citation)', summary.registry_linked);
  if (summary.registry_only_markers.length) {
    console.log(`  registry claims name ${summary.registry_only_markers.length} rsIDs not in any pack: ${summary.registry_only_markers.join(', ')}`);
  }
  console.log(`Disagreements to review: ${summary.rows_with_disagreements} rows`);
  for (const [kind, value] of Object.entries(summary.disagreements)) {
    console.log(`  ${kind.padEnd(44)} ${String(value).padStart(4)}  ${DISAGREEMENTS[kind]}`);
  }
  if (listKind) {
    const wanted = rows.filter((row) => row.disagreements.some((kind) => listKind === 'all' || kind === listKind));
    console.log(`\nRows${listKind === 'all' ? '' : ` with ${listKind}`} (${wanted.length}): pack, rsID, gene, tier label, variant type, disagreements`);
    for (const row of wanted) {
      console.log(`  ${row.pack}\t${row.rsid}\t${row.gene ?? ''}\t${row.evidence_tier_label ?? ''}\t${row.variant_type ?? ''}\t${row.disagreements.join(',')}`);
    }
  } else {
    console.log('Use --list <disagreement|all> to print the rows.');
  }
}

if (maxDisagreements !== null && Number.isFinite(maxDisagreements) && summary.rows_with_disagreements > maxDisagreements) {
  console.error(`Rows with eligibility disagreements (${summary.rows_with_disagreements}) exceed the allowed ${maxDisagreements}.`);
  process.exit(1);
}
