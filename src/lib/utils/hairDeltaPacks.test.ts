import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { derivePrsReadiness } from './prsReadiness';
import { buildSupportResourceContext } from './supportResourceContext';

/*
Regression tests for the hair-pack curation delta (2026-12-10): corrected orientation/provenance, the
unscored RSPO1 research gap, treatment-pharmacogenomics guardrails, and the unscored hair PRS module.
*/

interface Source { name: string; url: string }
interface PackMarker {
  rsid: string;
  effect_allele: string;
  effect_direction: string;
  variant_type?: string;
  evidence_tier?: string;
  interpretation?: string;
  orientation_source?: string;
  do_not_claim?: string[];
  expected_plus_alleles?: string[];
  sources?: Source[];
}

const PACK_DIR = join(__dirname, '..', 'marker-packs');
const readJson = <T>(name: string): T => JSON.parse(readFileSync(join(PACK_DIR, `${name}.json`), 'utf8')) as T;
const markers = (pack: string): PackMarker[] => readJson<{ markers: PackMarker[] }>(pack).markers;
const find = (pack: string, rsid: string): PackMarker => {
  const marker = markers(pack).find((item) => item.rsid === rsid);
  if (!marker) throw new Error(`${rsid} missing from ${pack}`);
  return marker;
};

describe('hair curation delta', () => {
  it('no longer attributes the Pirastu paper URL to Hagenaars anywhere', () => {
    const registry = readJson<{ sources: Record<string, Source> }>('source_registry').sources;
    const wrong = 'https://www.nature.com/articles/s41467-017-01490-8';
    expect(Object.values(registry).filter((source) => source.url === wrong)).toEqual([]);
    expect(registry.hair_baldness_gwas_hagenaars_2017.url).toBe('https://pubmed.ncbi.nlm.nih.gov/28196072/');
    expect(registry.hair_baldness_gwas_pirastu_2017.url).toBe('https://pubmed.ncbi.nlm.nih.gov/29146897/');
    for (const rsid of ['rs1160312']) {
      const sources = find('skin_hair_dermatology', rsid).sources ?? [];
      expect(sources.some((source) => source.url === wrong)).toBe(false);
      expect(sources.map((source) => source.url)).toEqual(
        expect.arrayContaining(['https://pubmed.ncbi.nlm.nih.gov/29146897/', 'https://pubmed.ncbi.nlm.nih.gov/28196072/']),
      );
    }
  });

  it('states the verified protein consequence of each pigmentation allele', () => {
    const mc1r = find('skin_hair_dermatology', 'rs1805007');
    expect(mc1r.effect_allele).toBe('T');
    expect(mc1r.orientation_source).toContain('p.Arg151Cys');
    expect(mc1r.orientation_source).not.toMatch(/rs174594|FADS2/);

    const slc = find('skin_hair_dermatology', 'rs16891982');
    expect(slc.effect_allele).toBe('C');
    expect(slc.expected_plus_alleles).toEqual(['C', 'G']);
    expect(slc.interpretation).toContain('forward C encodes SLC45A2 Leu374');
    expect(slc.interpretation).not.toContain('forward C encodes SLC45A2 Phe374');
  });

  it('keeps the RSPO1 locus an unscored research gap', () => {
    const gap = find('skin_hair_dermatology', 'rs10908366');
    expect(gap.variant_type).toBe('research_gap');
    expect(gap.effect_allele).toBe('');
    expect(gap.effect_direction).toBe('no_claim');
    expect(gap.evidence_tier).toBe('E_negative_evidence_or_gap');
    expect(gap.expected_plus_alleles).toBeUndefined();
  });

  it('keeps the still-unresolved hair candidates out of every pack', () => {
    // rs12565727 and rs2073963 were promoted on 2026-12-15 (skin/hair expansion dossier, two independent cohort
    // families, direction recomputed from GWAS Catalog V2), and rs2497938 on 2026-12-17 once the engine scored a single
    // haploid X call and the row carried an X-linked, men-only scope. The rest stay out: rs1511061 and rs2180439 lack
    // a verified direction or are LD proxies.
    const queued = ['rs1511061', 'rs2180439'];
    const manifest = readJson<{ packs: Array<{ id: string }> }>('manifest');
    const present = manifest.packs.flatMap(({ id }) => markers(id).map((marker) => marker.rsid));
    for (const rsid of queued) expect(present).not.toContain(rsid);
  });

  it('keeps SULT1A1, SRD5A2 and NRP2 markers from implying a drug choice, dose or response', () => {
    const entries: Array<[string, string]> = [
      ['pgx', 'rs9282861'],
      ['hormones_reproductive', 'rs523349'],
      ['hormones_reproductive', 'rs9282858'],
    ];
    for (const [pack, rsid] of entries) {
      const marker = find(pack, rsid);
      expect(marker.effect_direction).toBe('context_dependent');
      expect(marker.do_not_claim?.join(' ').toLowerCase()).toMatch(/minoxidil|finasteride/);
      expect(marker.interpretation).not.toMatch(/\b(responder|should take|recommended dose)\b/i);
    }
    const nrp2 = find('skin_hair_dermatology', 'rs3771033');
    expect(nrp2.evidence_tier).toMatch(/^C_candidate/);
  });

  it('registers the hair PRS as a context-only module that never produces a score', () => {
    const module = readJson<{ prs_modules: Array<{ id: string; output_policy: string; required_inputs: string[] }> }>('prs_registry')
      .prs_modules.find((item) => item.id === 'PRS_MALE_PATTERN_HAIR_LOSS');
    expect(module?.output_policy).toBe('context_only');
    expect(module?.required_inputs.join(' ')).toContain('independent validation');
    const readiness = derivePrsReadiness().find((item) => item.id === 'PRS_MALE_PATTERN_HAIR_LOSS');
    expect(readiness?.status).toBe('unscored');
    expect(readiness?.score).toBeNull();
  });

  it('resolves every hair topic source id in the source registry', () => {
    const guidance = readJson<{
      topic_contexts: Array<{ id: string; sources: string[] }>;
      source_ids: string[];
    }>('hair_health_guidance');
    const registry = readJson<{ sources: Record<string, Source> }>('source_registry').sources;
    for (const topic of guidance.topic_contexts) {
      for (const id of topic.sources) expect(registry[id], `${topic.id} -> ${id}`).toBeDefined();
    }
    for (const id of guidance.source_ids) expect(registry[id], id).toBeDefined();
  });

  it('routes androgen, treatment, density and greying questions to their own AI contexts', () => {
    const treatment = buildSupportResourceContext({
      packIds: [],
      profileContext: 'I use minoxidil for male pattern baldness and wonder about SULT1A1 and finasteride.',
    });
    const ids = treatment.hair_health?.topic_contexts.map((topic) => topic.id) ?? [];
    expect(ids).toEqual(expect.arrayContaining(['androgenetic_alopecia_genetic_architecture', 'hair_treatment_response_research']));
    expect(treatment.hair_health?.activation_basis).toBe('user_provided_hair_context');
    expect(treatment.hair_health?.marker_contexts).toEqual([]);
    expect(Object.keys(treatment.hair_health?.source_registry ?? {})).toEqual(
      expect.arrayContaining(['hair_minoxidil_sult_oral_activity_2024', 'hair_baldness_gwas_pirastu_2017']),
    );

    const grey = buildSupportResourceContext({ packIds: [], profileContext: 'My hair started greying early.' });
    expect(grey.hair_health?.topic_contexts.map((topic) => topic.id)).toContain('hair_greying_pigment_maintenance');

    const fine = buildSupportResourceContext({ packIds: [], profileContext: 'My hair is fine and I want to understand hair density.' });
    expect(fine.hair_health?.topic_contexts.map((topic) => topic.id)).toContain('hair_density_and_shaft_diameter');
  });

  it('keeps treatment evidence layers separate and states finasteride safety independent of genotype', () => {
    const guidance = readJson<{ topic_contexts: Array<{ id: string; evidence_layers?: Array<{ layer: string }>; medication_safety_context?: string }> }>('hair_health_guidance');
    const topic = guidance.topic_contexts.find((item) => item.id === 'hair_treatment_response_research');
    expect(topic?.evidence_layers?.map((item) => item.layer)).toEqual([
      'Established drug mechanism',
      'Population-level genetic association',
      'Molecular enzyme function',
      'Measured follicular enzyme activity',
      'Validated pharmacogenomic prescribing guidance',
      'Experimental treatment-response research',
    ]);
    expect(topic?.medication_safety_context).toMatch(/depression/i);
    expect(topic?.medication_safety_context).toMatch(/regardless of genotype/i);
    expect(topic?.medication_safety_context).toMatch(/pregnancy/i);
    const registry = readJson<{ sources: Record<string, Source & { notes: string }> }>('source_registry').sources;
    expect(registry.hair_baldness_gwas_hagenaars_2017.notes).toContain('52,874');
    expect(registry.hair_baldness_gwas_hagenaars_2017.notes).toContain('287 independent loci');
  });
});
