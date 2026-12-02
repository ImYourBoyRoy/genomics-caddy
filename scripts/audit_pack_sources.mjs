#!/usr/bin/env node
/**
 * Live-check PubMed identifiers used by curated marker packs.
 *
 * This tool verifies only that a PMID resolves and reports its indexed
 * title. Token overlap is a triage signal for manual review, never evidence
 * that a paper supports a marker, allele, direction, or clinical claim.
 * Marker context is included so reviewers can check the exact rsID, claimed
 * allele, outcome and user-facing wording together.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resourceDir = path.join(root, 'src', 'lib', 'marker-packs');
const args = new Set(process.argv.slice(2));
const live = args.has('--live');
const checkLinks = args.has('--links');
const jsonOutput = args.has('--json');
const limitArg = process.argv.slice(2).find((arg) => arg.startsWith('--limit='));
const limit = Math.max(1, Number(limitArg?.slice('--limit='.length) || 30));

const records = [];
const skippedDirectories = new Set(['discovery_catalog.json']);

function claimContext(context) {
  const reportCopy = context.report_copy && typeof context.report_copy === 'object'
    ? Object.fromEntries(Object.entries(context.report_copy)
      .filter(([key, value]) => key !== 'direction' && typeof value === 'string' && value.trim()))
    : undefined;
  return {
    rsid: context.rsid,
    id: context.id,
    gene: context.gene,
    effect_allele: context.effect_allele,
    effect_direction: context.effect_direction,
    variant_type: context.variant_type,
    impact: context.impact,
    interpretation: context.interpretation,
    report_copy: reportCopy,
  };
}

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { return { __error: error.message }; }
}

function visit(value, pack, context = {}, key = '') {
  if (Array.isArray(value)) {
    if (key === 'sources') {
      for (const source of value) {
        if (source && typeof source === 'object' && typeof source.url === 'string') {
          records.push({
            pack,
            owner: context.rsid || context.id || context.name || '(unscoped)',
            kind: 'source',
            source,
            claim: claimContext(context),
          });
        }
      }
      return;
    }
    if (key === 'effect_evidence') {
      for (const evidence of value) {
        if (!evidence || typeof evidence !== 'object') continue;
        const pmid = typeof evidence.source_pmid === 'string' ? evidence.source_pmid.trim() : '';
        const doi = typeof evidence.source_doi === 'string' ? evidence.source_doi.trim() : '';
        if (!pmid && !doi) continue;
        records.push({
          pack,
          owner: context.rsid || context.id || context.name || '(unscoped)',
          kind: 'effect_evidence',
          claim: claimContext(context),
          source: {
            name: [evidence.phenotype, evidence.comparison].filter(Boolean).join(' — ') || 'Structured effect estimate',
            url: pmid
              ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
              : `https://doi.org/${doi}`,
            evidence_type: 'Structured effect evidence',
            notes: `${evidence.measure || 'Effect'} ${evidence.estimate ?? ''} ${evidence.ci_low !== undefined ? `(CI ${evidence.ci_low}–${evidence.ci_high})` : ''}`.trim(),
          },
        });
      }
      return;
    }
    for (const child of value) visit(child, pack, context, key);
    return;
  }
  if (!value || typeof value !== 'object') return;
  const next = { ...context };
  for (const field of [
    'rsid', 'id', 'name', 'gene', 'condition', 'effect_allele',
    'effect_direction', 'variant_type', 'impact', 'interpretation',
  ]) {
    if (typeof value[field] === 'string') next[field] = value[field];
  }
  if (value.report_copy && typeof value.report_copy === 'object') next.report_copy = value.report_copy;
  for (const [childKey, child] of Object.entries(value)) {
    if (childKey === 'sources' && Array.isArray(child)) visit(child, pack, next, childKey);
    else visit(child, pack, next, childKey);
  }
}

for (const file of fs.readdirSync(resourceDir).filter((name) => name.endsWith('.json') && !skippedDirectories.has(name))) {
  const resource = readJson(path.join(resourceDir, file));
  if (resource.__error) continue;
  visit(resource, file);
}

const registry = readJson(path.join(resourceDir, 'source_registry.json'));
for (const [id, source] of Object.entries(registry.sources || {})) {
  if (source && typeof source.url === 'string') records.push({ pack: 'source_registry.json', owner: id, kind: 'source_registry', source });
}

function pubmedId(url) {
  return String(url || '').match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)(?:\/|$|[?#])/i)?.[1] || null;
}

function pmcId(url) {
  return String(url || '').match(/\bPMC(\d+)\b/i)?.[1] || null;
}

function decodeHtml(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function genericUrl(url) {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    const query = `${parsed.searchParams.get('term') || ''} ${parsed.searchParams.get('query') || ''} ${parsed.searchParams.get('q') || ''}`;
    const scopedVariantOrGeneQuery = /\brs\d+\b/i.test(query) || /\b[A-Z][A-Z0-9-]{1,19}\s*\[gene\]/i.test(query);
    const isSearch = /(?:\/search(?:\/|$)|[?&](?:term|query|q)=)/i.test(`${parsed.pathname}${parsed.search}`)
      && !scopedVariantOrGeneQuery;
    const isSiteRoot = path === '';
    const isKnownDirectory = (
      (parsed.hostname === 'www.ebi.ac.uk' && ['/gwas', '/gwas/home'].includes(path))
      || (parsed.hostname === 'www.ncbi.nlm.nih.gov' && path === '/clinvar' && !scopedVariantOrGeneQuery)
      || (parsed.hostname === 'cpicpgx.org' && path === '/guidelines')
      || (parsed.hostname === 'www.clinpgx.org' && path === '/cpic/guidelines')
      || (parsed.hostname === 'clinicalgenome.org' && path === '/working-groups/actionability')
      || (parsed.hostname === 'search.clinicalgenome.org' && path === '/kb/downloads')
      || (parsed.hostname === 'www.clinicalgenome.org' && path === '/curation-activities/clinical-actionability/browse-curations')
    );
    return isSearch || isSiteRoot || isKnownDirectory;
  } catch { return true; }
}

const uniquePmids = [...new Set(records.map((row) => pubmedId(row.source.url)).filter(Boolean))];
const uniquePmcids = [...new Set(records
  .filter(({ kind }) => kind !== 'effect_evidence')
  .map((row) => pmcId(row.source.url))
  .filter(Boolean))];
const metadata = new Map();
const pmcMetadata = new Map();
const linkChecks = new Map();
let liveError = null;
let pmcError = null;
if (live) {
  try {
    for (let index = 0; index < uniquePmids.length; index += 100) {
      const ids = uniquePmids.slice(index, index + 100);
      const url = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi');
      url.search = new URLSearchParams({ db: 'pubmed', id: ids.join(','), retmode: 'json' }).toString();
      const response = await fetch(url, { headers: { 'User-Agent': 'GenomicsCaddySourceAudit/1.0 (local research audit)' } });
      if (!response.ok) throw new Error(`PubMed ESummary returned HTTP ${response.status}`);
      const body = await response.json();
      for (const id of body.result?.uids || []) {
        const title = typeof body.result[id]?.title === 'string' ? body.result[id].title.trim() : '';
        metadata.set(id, title);
      }
    }
  } catch (error) {
    liveError = error.message;
  }

  // Resolve PMCID titles through NCBI's own ESummary metadata endpoint. A
  // returned title confirms identifier identity only; it does not establish
  // that the paper supports the attached variant, allele, direction, or claim.
  try {
    for (let index = 0; index < uniquePmcids.length; index += 100) {
      const ids = uniquePmcids.slice(index, index + 100);
      const url = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi');
      url.search = new URLSearchParams({ db: 'pmc', id: ids.join(','), retmode: 'json' }).toString();
      const response = await fetch(url, { headers: { 'User-Agent': 'GenomicsCaddySourceAudit/1.0 (local research audit)' } });
      if (!response.ok) throw new Error(`NCBI PMC ESummary returned HTTP ${response.status}`);
      const body = await response.json();
      for (const id of ids) {
        const item = body.result?.[id];
        const title = decodeHtml(String(item?.title || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
        const articleIds = Array.isArray(item?.articleids) ? item.articleids : [];
        const pmid = articleIds.find((articleId) => articleId.idtype === 'pmid')?.value || null;
        const doi = articleIds.find((articleId) => articleId.idtype === 'doi')?.value || null;
        pmcMetadata.set(id, { title: title || null, pmid, doi, status: response.status });
      }
    }
  } catch (error) {
    pmcError = error.message;
  }
}

if (live && checkLinks) {
  const uniqueUrls = [...new Set(records
    .filter(({ kind, source }) => kind !== 'effect_evidence'
      && typeof source?.url === 'string'
      && !pubmedId(source.url)
      && !genericUrl(source.url))
    .map(({ source }) => source.url))];
  let nextIndex = 0;
  async function checkUrl(url) {
    async function request(method, headers = {}) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(url, {
          method,
          headers: { 'User-Agent': 'GenomicsCaddySourceAudit/1.0 (local research audit)', ...headers },
          signal: controller.signal,
        });
        const result = { status: response.status, final_url: response.url };
        if (response.body) await response.body.cancel().catch(() => {});
        return result;
      } finally {
        clearTimeout(timer);
      }
    }
    try {
      let result = await request('HEAD');
      // Some repositories, proxies and CDNs return a different status for
      // HEAD than for a normal GET (including false 404/410 responses). Retry
      // every HTTP error with a one-byte ranged GET before classifying it.
      if (result.status >= 400) {
        try { result = await request('GET', { Range: 'bytes=0-0' }); }
        catch { /* retain a HEAD block as an unverified link */ }
      }
      const link_status = result.status >= 200 && result.status < 400
        ? 'reachable'
        : [404, 410].includes(result.status)
          ? 'dead'
          : 'blocked_or_transient';
      return [url, { ...result, link_status }];
    } catch (error) {
      return [url, { status: null, final_url: null, link_status: 'blocked_or_transient', error: error.message }];
    }
  }
  const workers = Array.from({ length: Math.min(4, uniqueUrls.length) }, async () => {
    while (nextIndex < uniqueUrls.length) {
      const index = nextIndex++;
      const [url, result] = await checkUrl(uniqueUrls[index]);
      linkChecks.set(url, result);
    }
  });
  await Promise.all(workers);
}

const stopWords = new Set(['and', 'the', 'for', 'with', 'from', 'this', 'that', 'are', 'was', 'were', 'not', 'associated', 'association', 'study', 'studies', 'gene', 'genes', 'polymorphism', 'polymorphisms', 'variant', 'variants', 'genetic', 'risk', 'disease', 'human', 'analysis', 'meta', 'review', 'effect', 'effects', 'response', 'impact', 'allele']);
function tokens(value) {
  return new Set(String(value || '').toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, ' ').split(/\s+/).filter((word) => word.length > 2 && !stopWords.has(word)));
}

const output = records.map(({ pack, owner, kind, source, claim }) => {
  const id = pubmedId(source.url);
  const pmc = kind === 'effect_evidence' ? null : pmcId(source.url);
  const title = id ? metadata.get(id) : pmc ? pmcMetadata.get(pmc)?.title : undefined;
  // effect_evidence has no authored citation title; its synthetic display name
  // is made from phenotype + comparison and cannot be compared with a paper
  // title. Keep it in the audit output, but do not report title overlap as a
  // citation defect.
  const sourceTokens = kind === 'effect_evidence' ? new Set() : tokens(source.name);
  const titleTokens = tokens(title);
  const overlap = !title || sourceTokens.size === 0
    ? null
    : [...sourceTokens].filter((word) => titleTokens.has(word)).length / sourceTokens.size;
  const registryDirectory = kind === 'source_registry' && genericUrl(source.url);
  const linkCheck = linkChecks.get(source.url);
  return {
    pack,
    owner,
    kind,
    claim,
    source: source.name || '',
    url: source.url,
    link_check: linkCheck || null,
    pmid: id,
    pmcid: pmc ? `PMC${pmc}` : null,
    title: title ?? null,
    metadata_status: live
      ? id && title
        ? 'resolved_title_requires_manual_review'
        : pmc && title
          ? 'resolved_pmc_title_requires_manual_review'
          : id
            ? 'title_missing_or_not_returned'
            : pmc
              ? 'pmc_title_missing_or_not_returned'
              : 'not_a_direct_pubmed_or_pmc_id'
      : 'not_checked',
    title_name_overlap: overlap === null ? null : Math.round(overlap * 100) / 100,
    url_class: registryDirectory ? 'reference_directory' : genericUrl(source.url) ? 'generic_or_search_claim_source' : 'direct_or_specific_reference',
    review_hint: registryDirectory
      ? null
      : genericUrl(source.url)
      ? 'generic_or_search_url'
      : linkCheck?.link_status === 'dead'
        ? 'dead_source_url'
      : live && id && !title
        ? 'pubmed_title_missing'
      : live && pmc && !title
        ? 'pmc_title_missing'
      : live && overlap !== null && overlap < 0.15
          ? 'low_title_name_overlap_manual_review'
          : null,
  };
});

const byPack = {};
for (const row of output) byPack[row.pack] = (byPack[row.pack] || 0) + 1;
const summary = {
  live,
  direct_source_records: records.length,
  unique_pubmed_ids: uniquePmids.length,
  pubmed_titles_returned: live ? [...metadata.values()].filter(Boolean).length : null,
  pubmed_title_missing: live ? [...metadata.values()].filter((title) => !title).length : null,
  unique_pmc_ids: uniquePmcids.length,
  pmc_titles_returned: live ? [...pmcMetadata.values()].filter((row) => row.title).length : null,
  pmc_title_missing: live ? [...pmcMetadata.values()].filter((row) => !row.title).length : null,
  pmc_error: pmcError,
  generic_or_search_urls: output.filter((row) => row.kind !== 'source_registry' && row.review_hint === 'generic_or_search_url').length,
  reference_directory_urls: output.filter((row) => row.kind === 'source_registry' && row.url_class === 'reference_directory').length,
  non_pubmed_specific_urls_checked: linkChecks.size,
  non_pubmed_urls_reachable: [...linkChecks.values()].filter((row) => row.link_status === 'reachable').length,
  non_pubmed_urls_dead: [...linkChecks.values()].filter((row) => row.link_status === 'dead').length,
  non_pubmed_urls_blocked_or_transient: [...linkChecks.values()].filter((row) => row.link_status === 'blocked_or_transient').length,
  low_title_name_overlap_review_hints: output.filter((row) => row.review_hint === 'low_title_name_overlap_manual_review').length,
  by_pack: byPack,
  limitations: [
    'A PMID resolving successfully does not prove that the article supports the attached gene, rsID, allele, direction, or claim.',
    'Low title/name overlap is a review hint only; broad GWAS papers and locus studies may be relevant without naming a marker in the title.',
    checkLinks ? 'A reachable HTTP response confirms link availability only; it does not prove the link supports the attached variant, allele, outcome, or claim.' : 'Non-PubMed links are not live-verified unless --links is supplied with --live.',
  ],
  live_error: liveError,
};

if (jsonOutput) {
  console.log(JSON.stringify({ summary, records: output }, null, 2));
} else {
  console.log(`Source records: ${summary.direct_source_records}; PubMed IDs: ${summary.unique_pubmed_ids}; ${live ? `titles returned: ${summary.pubmed_titles_returned}` : 'PubMed titles not checked (use --live)'}`);
  if (live) console.log(`PMC IDs: ${summary.unique_pmc_ids}; article titles returned: ${summary.pmc_titles_returned}; titles missing: ${summary.pmc_title_missing}`);
  console.log(`Generic/search URLs: ${summary.generic_or_search_urls}; ${live ? `title/name review hints: ${summary.low_title_name_overlap_review_hints}` : 'title/name matching not checked'}`);
  if (checkLinks && live) console.log(`Non-PubMed specific URLs checked: ${summary.non_pubmed_specific_urls_checked}; reachable: ${summary.non_pubmed_urls_reachable}; dead: ${summary.non_pubmed_urls_dead}; blocked/transient: ${summary.non_pubmed_urls_blocked_or_transient}`);
  console.log('Title/name hints are not source verdicts; manually inspect the cited paper and the attached allele/phenotype claim.');
  if (liveError) console.error(`Live PubMed lookup failed: ${liveError}`);
  const hints = output.filter((row) => row.review_hint).slice(0, limit);
  for (const row of hints) console.log(`${row.pack}\t${row.owner}\t${row.pmid || 'NO_PMID'}\t${row.source}\t${row.title || row.review_hint}`);
  if (hints.length < output.filter((row) => row.review_hint).length) console.log(`... ${output.filter((row) => row.review_hint).length - hints.length} additional review hints omitted; use --json for full output.`);
}

if (liveError || summary.non_pubmed_urls_dead > 0) process.exitCode = 1;
