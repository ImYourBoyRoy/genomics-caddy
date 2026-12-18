import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
Regression tests for effect alleles that were curated backwards and later corrected against primary sources
(GWAS Catalog, CPIC, ClinVar, dbSNP). Alleles are checked in forward-strand terms, as the engine counts them.
*/

interface PackMarker {
  rsid: string;
  gene: string;
  variant_name?: string;
  impact?: string;
  interpretation?: string;
  raw_dna_limitation?: string;
  effect_allele: string;
  effect_direction: string;
  variant_type?: string;
  evidence_tier?: string;
  clinical_confirmation_required?: boolean;
  expected_plus_alleles?: string[];
  effect_allele_strand_basis?: string;
  effect_allele_strand_evidence?: string;
  effect_magnitude?: string;
  effect_evidence?: Array<{ measure: string; estimate?: number; contrast: string; phenotype: string; verification_status: string; source_pmid?: string; estimate_allele?: string; follow_up?: string }>;
  clinical_actionability?: { level: string; basis: string };
}

const PACK_DIR = join(__dirname, '..', 'marker-packs');
const COMPLEMENT: Record<string, string> = { A: 'T', C: 'G', G: 'C', T: 'A' };

function loadMarkers(): Array<PackMarker & { pack: string }> {
  const manifest = JSON.parse(readFileSync(join(PACK_DIR, 'manifest.json'), 'utf8')) as { packs: Array<{ id: string }> };
  return manifest.packs.flatMap(({ id }) =>
    (JSON.parse(readFileSync(join(PACK_DIR, `${id}.json`), 'utf8')) as { markers: PackMarker[] }).markers.map((marker) => ({ ...marker, pack: id })),
  );
}

/** The forward-strand allele the engine counts: the curated letter if it is in the plus set, else its complement. */
function forwardEffect(marker: PackMarker): string | null {
  const set = marker.expected_plus_alleles;
  const allele = marker.effect_allele.toUpperCase();
  if (!set || allele.length !== 1 || !(allele in COMPLEMENT)) return null;
  if (set.includes(allele)) return allele;
  return set.includes(COMPLEMENT[allele]) ? COMPLEMENT[allele] : null;
}

const markers = loadMarkers();
const entriesFor = (rsid: string) => markers.filter((marker) => marker.rsid === rsid);

describe('corrected effect alleles', () => {
  const expected: Array<[string, string, string]> = [
    ['rs10494366', 'G', 'NOS1AP G lengthens QT'],
    ['rs10741657', 'G', 'CYP2R1 G lowers 25(OH)D'],
    ['rs12785878', 'G', 'DHCR7 G lowers 25(OH)D'],
    ['rs2237897', 'T', 'KCNQ1 T is the protective allele'],
    ['rs1056836', 'C', 'CYP1B1 C encodes Val432'],
    ['rs2104772', 'A', 'TNC A is the reported tendinopathy allele'],
    ['rs9923231', 'T', 'VKORC1 T is the warfarin-sensitivity allele on the forward strand'],
    ['rs147390019', 'A', 'NUDT15*4 is the forward A allele'],
    ['rs225014', 'C', 'DIO2 forward C encodes Ala92 (the curated letter A had been the amino acid, not the base)'],
    ['rs699', 'G', 'AGT forward G encodes Thr235 (the curated letter T had been the amino acid, not the base)'],
    // 2026-12-14 primary-source pass (docs/superpowers/specs/2026-12-14-p3-allele-fix-evidence.md)
    ['rs7454108', 'C', 'HLA-DQ8 tag is the minor forward C; Monsuur 2008 writes it as reverse-strand G'],
    ['rs2276109', 'C', 'MMP12 -82G on the reverse-strand gene is forward C, the higher-FEV1 minor allele'],
    ['rs10516526', 'G', 'GSTCD G is the higher-FEV1 coded allele in Repapi 2010'],
    ['rs7212938', 'G', 'GSDMA G is the asthma-with-hay-fever risk allele in Ferreira 2014'],
    ['rs6756629', 'A', 'ABCG5 minor A is counted because forward G is more than 90% common'],
    ['rs1823125', 'G', 'PAX8-region G is the longer-sleep minor allele in Gottlieb 2015'],
    ['rs10917469', 'G', 'CAPZB-region minor G; the GWAS Catalog reports A as the higher-TSH allele'],
    ['rs3740393', 'G', 'CNNM2 G is the coded magnesium-lowering allele in Meyer 2010'],
    ['rs4727338', 'G', '7q21.3 G is the fracture-risk allele in Estrada 2012'],
    // 2026-12-15 skin/hair expansion (docs/superpowers/specs/2026-12-15-expansion-skin-hair.md)
    ['rs12565727', 'A', 'CIROZ-region A raises male-pattern baldness odds (Li 2012; Hagenaars 2017 G lowers the score)'],
    ['rs2073963', 'G', 'HDAC9 G raises male-pattern baldness odds'],
    ['rs9287638', 'A', '2q37 A raises male-pattern baldness odds'],
    ['rs6945541', 'C', '7q11.22 C raises male-pattern baldness odds'],
    ['rs10502861', 'C', 'SLC14A2 C raises male-pattern baldness odds'],
    ['rs12821256', 'C', 'KITLG-region C is the blond-hair allele (Sulem, Morgan, Lona-Durazo)'],
    ['rs33980500', 'T', 'TRAF3IP2 T raises psoriasis odds'],
    ['rs7709212', 'T', 'IL12B-region T raises psoriasis odds'],
    ['rs13015714', 'G', 'IL18R1 G raises atopic dermatitis odds'],
    ['rs479844', 'G', 'OVOL1-region G raises atopic dermatitis odds'],
    // 2026-12-17 neuro/sleep/pain expansion (docs/superpowers/specs/2026-12-15-expansion-neuro-sleep-pain.md)
    ['rs12193446', 'G', 'LAMA2 G is the less-myopic allele; the forward A allele (about 91% in Europeans) is more myopic'],
    ['rs7744813', 'A', 'KCNQ5 A is the more-myopic allele'],
    ['rs634990', 'C', 'GJD2-region C is the more-myopic allele'],
    ['rs1550094', 'G', 'PRSS56 G is the more-myopic allele'],
    ['rs7042950', 'G', 'RORB G is the more-myopic allele'],
    ['rs5442', 'A', 'GNB3 A is the more-myopic allele'],
    ['rs9493627', 'A', 'EYA4 A carries slightly higher hearing-impairment odds'],
    // 2026-12-17 nutrition/gut/muscle/bone/respiratory/allergy expansion (docs/superpowers/specs/2026-12-15-expansion-nutrition-gut-muscle-respiratory.md)
    ['rs2472297', 'T', 'CYP1A1/CYP1A2 T is the curated effect allele'],
    ['rs4410790', 'T', 'AHR T is the curated effect allele'],
    ['rs34324219', 'A', 'TCN1 A is the curated effect allele'],
    ['rs3925584', 'T', 'MPPED2/DCDC1 T is the curated effect allele'],
    ['rs13146355', 'A', 'SHROOM3 A is the curated effect allele'],
    ['rs4072037', 'T', 'MUC1 T is the curated effect allele'],
    ['rs2229738', 'T', 'CPT1A T is the curated effect allele'],
    ['rs10761659', 'G', '10q21 G is the curated effect allele'],
    ['rs2836878', 'G', '21q22 G is the curated effect allele'],
    ['rs6017342', 'C', 'HNF4A region C is the curated effect allele'],
    ['rs6426833', 'A', 'RNF186/OTUD3 A is the curated effect allele'],
    ['rs3764147', 'G', 'LACC1 G is the curated effect allele'],
    ['rs2816958', 'G', 'NR5A2 G is the curated effect allele'],
    ['rs7609897', 'G', 'COLQ G is the curated effect allele'],
    ['rs12568930', 'T', '1p36 T is the curated effect allele'],
    ['rs12720356', 'C', 'TYK2 C is the curated effect allele'],
    ['rs3024493', 'A', 'IL10 A is the curated effect allele'],
    ['rs16940186', 'C', '16q24.1 C is the curated effect allele'],
    ['rs7134599', 'A', 'IFNG-AS1 region A is the curated effect allele'],
    ['rs11559024', 'C', 'CKM C is the curated effect allele'],
    ['rs61751507', 'T', 'CPN1 T is the curated effect allele'],
    ['rs884205', 'A', 'TNFRSF11A A is the curated effect allele'],
    ['rs1878526', 'A', '2q14 A is the curated effect allele'],
    ['rs118115924', 'T', 'DDN/WNT1 region T is the curated effect allele'],
    ['rs17280293', 'G', 'ADGRG6 G is the curated effect allele'],
    ['rs1529672', 'A', 'RARB A is the curated effect allele'],
    ['rs2571445', 'G', 'TNS1 G is the curated effect allele'],
    ['rs1059513', 'T', 'STAT6 T is the curated effect allele'],
    ['rs2155219', 'T', '11q13.5 T is the curated effect allele'],
    // 2026-12-17 held-row review: rs2497938 (X-linked, men-only scope) and rs1438673 (TSLP-region neighbour, r2 below 0.2)
    ['rs2497938', 'T', 'Xq12 T raises male-pattern baldness odds (Li 2012; Hagenaars 2017 C lowers the score)'],
    ['rs1438673', 'C', 'WDR36-region C raises allergic disease odds in every record that states an allele'],
    ['rs35444', 'A', 'TBX3-AS1-region A raises systolic blood pressure (Giri 2018 outlier treated as a swapped label)'],
    ['rs1359790', 'G', 'LINC01080 G raises type 2 diabetes odds (Saito 2026 record, study-wide inverted, treated as a coding error)'],
    ['rs560887', 'C', 'G6PC2 / SPC25 C raises fasting glucose (Zoodsma 2025 metabolomics record states the opposite, disclosed, not dismissed)'],
    ['rs10938397', 'G', 'PRDX4P1 - THAP12P9 G raises BMI (Wong 2022 record states the opposite, disclosed, not dismissed)'],
    ['rs6813195', 'C', 'RPS3AP18 - TMEM154 C raises type 2 diabetes odds (Saito 2026 quarantined as a suspected systematic inversion, Elashi 2024 disclosed)'],
    ['rs9982601', 'T', 'KCNE2/LINC00310/MRPS6 T raises coronary artery disease and myocardial infarction odds (European-ancestry records; Saudi study not counted)'],
    ['rs17730281', 'G', 'WDR72 G lowers eGFR and raises BUN, creatinine and CKD odds (records coded G or A, all aligned)'],
    // 2026-12-17 metabolic/cardiovascular/kidney expansion (docs/superpowers/specs/2026-12-15-expansion-metabolic-cardio-kidney.md; V2 re-read 2026-12-17-metabolic-v2-reread.md)
    ['rs29941', 'G', 'KCTD15 G is the curated effect allele'],
    ['rs1046896', 'T', 'FN3KRP T is the curated effect allele'],
    ['rs1552224', 'A', 'ARAP1 A is the curated effect allele'],
    ['rs1799884', 'T', 'GCK T is the curated effect allele'],
    ['rs3101336', 'C', 'LINC02796 C is the curated effect allele'],
    ['rs3817334', 'T', 'MTCH2 T is the curated effect allele'],
    ['rs4737009', 'A', 'ANK1 A is the curated effect allele'],
    ['rs7138803', 'A', 'BCDIN3D A is the curated effect allele'],
    ['rs10182181', 'G', 'ADCY3 G is the curated effect allele'],
    ['rs10968576', 'G', 'LINGO2 G is the curated effect allele'],
    ['rs11257655', 'T', 'CDC123 T is the curated effect allele'],
    ['rs12429545', 'A', 'ZNF646P1 A is the curated effect allele'],
    ['rs12454712', 'C', 'BCL2 C is the curated effect allele'],
    ['rs12578595', 'C', 'RN7SKP15 C is the curated effect allele'],
    ['rs13021737', 'G', 'LINC01875 G is the curated effect allele'],
    ['rs676210', 'A', 'APOB A is the curated effect allele'],
    ['rs880315', 'C', 'CASZ1 C is the curated effect allele'],
    ['rs883079', 'T', 'TBX5 T is the curated effect allele'],
    ['rs1173771', 'G', 'NPR3 G is the curated effect allele'],
    ['rs1327235', 'G', 'LINC02871 G is the curated effect allele'],
    ['rs1883025', 'C', 'ABCA1 C is the curated effect allele'],
    ['rs2066865', 'A', 'FGG A is the curated effect allele'],
    ['rs2068888', 'G', 'CYP26A1 G is the curated effect allele'],
    ['rs2954038', 'A', 'TRIB1AL A is the curated effect allele'],
    ['rs4846914', 'A', 'GALNT2 A is the curated effect allele'],
    ['rs6021247', 'A', 'NFATC2 A is the curated effect allele'],
    ['rs9958734', 'C', 'LIPG C is the curated effect allele'],
    ['rs10128711', 'C', 'SPTY2D1 C is the curated effect allele'],
    ['rs16986953', 'A', 'LINC01808 A is the curated effect allele'],
    ['rs17477177', 'C', 'CCDC71L C is the curated effect allele'],
    ['rs1471633', 'T', 'PDZK1 T is the curated effect allele'],
    ['rs9895661', 'T', 'BCAS3 T is the curated effect allele'],
    // 2026-12-17 hormone/immune/thyroid expansion (docs/superpowers/specs/2026-12-15-expansion-hormone-immune-thyroid.md; verification 2026-12-17-hormone-immune-thyroid-verification.md)
    ['rs3820282', 'T', 'WNT4 T is the curated effect allele'],
    ['rs10453225', 'G', 'LINC01505 G is the curated effect allele'],
    ['rs1400974', 'A', 'PLCL1 region A is the curated effect allele'],
    ['rs7759938', 'C', 'LIN28B-AS1 C is the curated effect allele'],
    ['rs2277339', 'T', 'HSD17B6 T is the curated effect allele'],
    ['rs56167332', 'A', 'IL12B-AS1 A is the curated effect allele'],
    ['rs7731626', 'G', 'ANKRD55 G is the curated effect allele'],
    ['rs2431697', 'T', 'MIR3142HG T is the curated effect allele'],
    ['rs7097397', 'G', 'WDFY4 G is the curated effect allele'],
    ['rs10748781', 'C', 'LINC01475 C is the curated effect allele'],
    ['rs13015993', 'A', 'TESHL A is the curated effect allele'],
    ['rs3813582', 'T', 'LINC01229 T is the curated effect allele'],
    ['rs7955258', 'G', 'B4GALNT3 G is the curated effect allele'],
  ];
  it.each(expected)('%s counts forward allele %s (%s)', (rsid, allele) => {
    const entries = entriesFor(rsid);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) expect(forwardEffect(entry), `${entry.pack}:${rsid}`).toBe(allele);
  });

  it('writes the VKORC1 allele set on the forward strand', () => {
    for (const entry of entriesFor('rs9923231')) expect([...(entry.expected_plus_alleles ?? [])].sort()).toEqual(['C', 'T']);
  });

  it('treats KCNQ1 rs2237897 as protective because the risk allele is near-universal in Europeans', () => {
    for (const entry of entriesFor('rs2237897')) expect(entry.effect_direction).toBe('protective');
  });

  it('labels the NUDT15 and ESR1 markers with their real names', () => {
    expect(entriesFor('rs147390019')[0].variant_name).toMatch(/NUDT15\*4/);
    expect(entriesFor('rs186364861')[0].variant_name).toMatch(/NUDT15\*5/);
    expect(entriesFor('rs1801132').every((entry) => !/pvu?ll/i.test(entry.variant_name ?? ''))).toBe(true);
  });

  it('does not ask for clinical confirmation of BRCA2 K3326X, which the ENIGMA expert panel classifies as benign', () => {
    for (const entry of entriesFor('rs11571833')) expect(entry.clinical_confirmation_required).toBe(false);
  });

  it('types the HSD17B13 rs72613567 insertion as an indel in every pack, never as a single-base SNP', () => {
    const entries = entriesFor('rs72613567');
    expect(entries.length).toBeGreaterThan(1);
    for (const entry of entries) {
      expect(entry.variant_type, `${entry.pack}:rs72613567`).toBe('indel');
      expect(entry.effect_allele, `${entry.pack}:rs72613567`).toBe('TA insertion');
      expect(forwardEffect(entry), `${entry.pack}:rs72613567`).toBeNull();
    }
  });

  it('keeps same-pack context cross-references out of the SNP evaluator when the base rsID is scored beside them', () => {
    // A suffixed identifier can never match a genotype row, so typing it as a SNP reports a false "no call present".
    const crossReferences: Array<[string, string]> = [
      ['rs7574865_SLE_RA_CONTEXT', 'rs7574865'],
      ['rs7412_APOE_E2_CONTEXT', 'rs7412'],
      // 2026-12-15 round 2 (docs/superpowers/specs/2026-12-15-p3-round2-evidence.md)
      ['rs2070744_NOS3_DUP_CONTEXT', 'rs2070744'],
      ['rs523349_AR_CONTEXT', 'rs523349'],
    ];
    for (const [id, base] of crossReferences) {
      const contexts = entriesFor(id);
      expect(contexts.length, id).toBe(1);
      const context = contexts[0];
      expect(context.variant_type, id).toBe('locus');
      const scoredBase = entriesFor(base).filter((entry) => entry.pack === context.pack);
      expect(scoredBase.length, `${context.pack}:${base}`).toBeGreaterThan(0);
      for (const entry of scoredBase) expect(forwardEffect(entry), `${entry.pack}:${base}`).not.toBeNull();
      expect(context.raw_dna_limitation, id).toContain(`Context cross-reference to ${base}`);
    }
  });

  it('leaves the APOE kidney context row alone: rs429358 is not scored in the kidney pack, so it is not a cross-reference', () => {
    const context = entriesFor('rs429358_APOE_KIDNEY_CONTEXT');
    expect(context.length).toBe(1);
    expect(entriesFor('rs429358').filter((entry) => entry.pack === context[0].pack)).toEqual([]);
  });

  it('labels rs4727338 with the 7q21.3 locus gene SLC25A13 and keeps its bone guidance match', () => {
    const entries = entriesFor('rs4727338');
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) expect(entry.gene, `${entry.pack}:rs4727338`).toBe('SLC25A13');
    const guidance = JSON.parse(readFileSync(join(PACK_DIR, 'actionability_guidance.json'), 'utf8')) as { rules: Array<{ id: string; genes: string[] }> };
    const bone = guidance.rules.find((rule) => rule.id === 'bone_mineral_density_context');
    expect(bone?.genes).toContain('SLC25A13');
    expect(bone?.genes).not.toContain('CRHR2');
  });

  it('does not tell the reader that the rs1823125 direction is unestablished while stating the longer-sleep direction', () => {
    for (const entry of entriesFor('rs1823125')) {
      expect(entry.interpretation, entry.pack).toMatch(/longer usual sleep duration/);
      expect(entry.interpretation, entry.pack).not.toMatch(/not established/);
    }
  });
});

/*
Round 2 (2026-12-15): rows that primary evidence could not settle stay unscored on purpose. This test pins that state so a
later edit cannot start scoring them without the evidence named in docs/superpowers/specs/2026-12-15-p3-round2-evidence.md.
*/
describe('rows left fail-closed after the round 2 evidence pass', () => {
  const failClosed: Array<[string, string]> = [
    ['rs851056', 'SOST site, G/C near 50% in every population, conflicting candidate-gene directions'],
    ['rs2284746', 'C/G near 50%, newer UK Biobank-based records give the opposite FEV1/FVC sign'],
    ['rs11046205', 'effect allele and direction are not in any open source'],
    ['rs12934922', 'no open primary source gives a stand-alone 267S direction'],
  ];
  it.each(failClosed)('%s has no strand basis and cannot be scored (%s)', (rsid) => {
    const entries = entriesFor(rsid);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      expect(entry.effect_allele_strand_basis, `${entry.pack}:${rsid}`).toBeUndefined();
      const set = new Set(entry.expected_plus_alleles ?? []);
      const palindromic = set.size === 2 && ((set.has('A') && set.has('T')) || (set.has('C') && set.has('G')));
      // Either no allele set (not evaluated) or a palindromic set without a basis (quarantined).
      expect(set.size === 0 || palindromic, `${entry.pack}:${rsid}`).toBe(true);
    }
  });
});

/*
The same SNP must be counted on the same allele in every pack, or one report shows a person as a carrier in one
place and not in another. The one deliberate exception is ADORA2A rs5751876, where the literature really differs by
phenotype: T for caffeine-induced anxiety (Alsene 2003) and C for caffeine's effect on sleep (Retey 2007). Any other
disagreement fails here and needs a decision (the six former framing differences, IL10, ESR1 PvuII, SOD2, COMT,
CYP1A2 and TNFSF11, were aligned on 2026-11-28).
*/
const PHENOTYPE_SPECIFIC_ALLELE_DIFFERENCES = ['rs5751876'];

describe('cross-pack consistency', () => {
  it('does not label unscored panel and route records as personal risk or protection', () => {
    const routeOnlyTypes = new Set([
      'guardrail', 'gene_panel', 'hla_panel', 'copy_number_variant', 'repeat',
      'microsatellite', 'polygenic_panel', 'polygenic_trait', 'research_gap',
      'no_claim_guardrail', 'prs_panel', 'clinical_overlay', 'pathway_panel',
      'research_panel', 'prs_module', 'copy_number_variant_panel', 'syndrome_panel',
      'variant_panel', 'pharmacogenomic_panel', 'pharmacogenomic_repeat',
    ]);
    const directNonRsIdTypes = new Set(['hla_allele', 'rare_variant', 'repeat']);
    const falselyDirectional = markers.filter((marker) =>
      ['risk', 'protective'].includes(marker.effect_direction)
      && !(
        (/^rs\d+$/i.test(marker.rsid) && Boolean(marker.effect_allele)
          && !routeOnlyTypes.has(String(marker.variant_type || '').toLowerCase()))
        || directNonRsIdTypes.has(String(marker.variant_type || '').toLowerCase())
      ),
    ).map((marker) => `${marker.pack}:${marker.rsid}`);
    expect(falselyDirectional).toEqual([]);
  });

  it('counts one SNP on one allele across packs, except the documented phenotype-specific ADORA2A case', () => {
    const byRsid = new Map<string, Set<string>>();
    for (const marker of markers) {
      const allele = forwardEffect(marker);
      if (allele) byRsid.set(marker.rsid, (byRsid.get(marker.rsid) ?? new Set()).add(allele));
    }
    const conflicts = [...byRsid].filter(([, alleles]) => alleles.size > 1).map(([rsid]) => rsid).sort();
    expect(conflicts).toEqual([...PHENOTYPE_SPECIFIC_ALLELE_DIFFERENCES].sort());
  });

  it('counts the same forward allele wherever a marker makes a directional (risk or protective) claim', () => {
    const byRsid = new Map<string, Set<string>>();
    for (const marker of markers) {
      if (!['risk', 'protective'].includes(marker.effect_direction)) continue;
      const allele = forwardEffect(marker);
      if (!allele) continue;
      byRsid.set(marker.rsid, (byRsid.get(marker.rsid) ?? new Set()).add(`${marker.effect_direction}:${allele}`));
    }
    const conflicts = [...byRsid].filter(([, values]) => {
      const alleles = new Set([...values].map((value) => value.split(':')[1]));
      return alleles.size > 1;
    });
    expect(conflicts.map(([rsid]) => rsid)).toEqual([]);
  });
});

/*
A/T and C/G sites cannot be strand-checked from their alleles, so the engine only scores them when the pack
names how the effect allele's strand was established. These markers are deliberately quarantined (raw genotype
shown, nothing scored) until a curator sources them. Adding a palindromic marker without a basis fails here;
sourcing one means adding effect_allele_strand_basis/evidence and removing it from this list.
*/
const QUARANTINED_PALINDROMIC = new Set([
  'rs12934922', // BCMO1 R267S: the reduced-conversion allele needs a named paper (Ensembl: forward T encodes Ser)
  'rs41423247', // NR3C1 BclI: the gene is on the minus strand and the published minor G matches forward C (EUR 0.38), so the curated G is probably inverted
  'rs42524', // COL1A2
  'rs6295', // HTR1A C-1019G: minus-strand gene, EUR G 0.458 vs C 0.542 is too close to settle by frequency
  'rs222747', // TRPV1 M315I
  'rs9540745', // PCDH9: no effect-allele frequency or consequence source
]);
const STRAND_BASES = new Set(['protein_consequence', 'gene_strand_nomenclature', 'reported_allele_frequency', 'primary_source']);

describe('palindromic effect-allele strand basis', () => {
  const palindromic = markers.filter((marker) => {
    const set = new Set(marker.expected_plus_alleles ?? []);
    return set.size === 2 && ((set.has('A') && set.has('T')) || (set.has('C') && set.has('G')));
  });

  it('finds the palindromic markers', () => {
    expect(palindromic.length).toBeGreaterThan(40);
  });

  it('requires a named strand basis with evidence, unless the marker is knowingly quarantined', () => {
    const unsourced = palindromic
      .filter((marker) => !marker.effect_allele_strand_basis)
      .map((marker) => marker.rsid)
      .filter((rsid) => !QUARANTINED_PALINDROMIC.has(rsid));
    expect([...new Set(unsourced)]).toEqual([]);
  });

  it('keeps basis values valid and never marks a quarantined marker as sourced without removing it from the list', () => {
    for (const marker of palindromic.filter((item) => item.effect_allele_strand_basis)) {
      expect(STRAND_BASES.has(marker.effect_allele_strand_basis as string), `${marker.rsid} basis`).toBe(true);
      expect((marker.effect_allele_strand_evidence ?? '').trim().length, `${marker.rsid} evidence`).toBeGreaterThan(20);
      expect(QUARANTINED_PALINDROMIC.has(marker.rsid), `${marker.rsid} is sourced; remove it from the quarantine list`).toBe(false);
    }
  });
});

describe('effect-size evidence', () => {
  it('backs every "large" effect magnitude with a source-checked ratio estimate of about 2 or more', () => {
    const large = markers.filter((marker) => marker.effect_magnitude === 'large');
    expect(large.length).toBeGreaterThan(0);
    for (const marker of large) {
      const backed = (marker.effect_evidence ?? []).some(
        (record) => record.verification_status === 'primary_source_checked' && ['OR', 'RR', 'HR'].includes(record.measure) && Number(record.estimate) >= 2,
      );
      expect(backed, `${marker.pack}:${marker.rsid}`).toBe(true);
    }
  });

  it('keeps PTPN22 and PNPLA3 effect sizes tied to what the original studies measured', () => {
    const ptpn22 = entriesFor('rs2476601').flatMap((marker) => marker.effect_evidence ?? []);
    expect(ptpn22.some((record) => record.estimate === 4.57 && record.contrast === 'two_copies_vs_none' && /rheumatoid-factor-positive/i.test(record.phenotype) && record.source_pmid === '15674368')).toBe(true);
    const pnpla3 = entriesFor('rs738409').flatMap((marker) => marker.effect_evidence ?? []);
    expect(pnpla3.length).toBeGreaterThan(0);
    for (const record of pnpla3) expect(record.phenotype).toMatch(/hepatic fat/i);
  });
});

describe('structured effect sizes and actionability', () => {
  const pick = (rsid: string) => entriesFor(rsid).flatMap((marker) => marker.effect_evidence ?? []);

  it('records the primary-source estimates for Factor V Leiden, prothrombin, HFE, TCF7L2, KCNQ1 and APOE', () => {
    expect(pick('rs6025').map((record) => record.estimate).sort()).toEqual([11.45, 4.22]);
    expect(pick('rs1799963').map((record) => record.estimate).sort()).toEqual([2.79, 6.74]);
    const hfe = pick('rs1800562');
    expect(hfe.some((record) => record.measure === 'penetrance' && record.estimate === 0.284 && /men/.test(record.phenotype))).toBe(true);
    expect(hfe.some((record) => record.measure === 'penetrance' && record.estimate === 0.012 && /women/.test(record.phenotype))).toBe(true);
    expect(pick('rs7903146').every((record) => record.contrast === 'per_copy' && record.estimate === 1.37)).toBe(true);
    for (const record of pick('rs429358')) expect(record.phenotype).toBe('Alzheimer disease');
  });

  it('states the KCNQ1 odds ratio for the risk allele C, not the counted protective T', () => {
    for (const record of pick('rs2237897')) expect(record.estimate_allele).toBe('C');
  });

  it('does not escalate APOE: evidence is recorded but the curator large-effect gate stays unset', () => {
    for (const marker of [...entriesFor('rs429358'), ...entriesFor('rs7412')]) expect(marker.effect_magnitude).toBeUndefined();
  });

  it('requires a follow-up window on every absolute risk and penetrance record', () => {
    for (const marker of markers) {
      for (const record of marker.effect_evidence ?? []) {
        if (['penetrance', 'absolute_risk'].includes(record.measure)) expect((record.follow_up ?? '').length, `${marker.rsid}`).toBeGreaterThan(0);
      }
    }
  });

  it('names a guideline for guideline_action and keeps every actionability basis substantive', () => {
    for (const marker of markers.filter((item) => item.clinical_actionability)) {
      const { level, basis } = marker.clinical_actionability!;
      expect(basis.length, `${marker.rsid}`).toBeGreaterThan(20);
      if (level === 'guideline_action') expect(basis, `${marker.rsid}`).toMatch(/PMID \d+/);
    }
    expect(entriesFor('rs1800562').every((marker) => marker.clinical_actionability?.level === 'guideline_action')).toBe(true);
  });

  it('keeps every ratio estimate consistent with the marker direction when it is stated for the counted allele', () => {
    const problems: string[] = [];
    for (const marker of markers) {
      if (!['risk', 'protective'].includes(marker.effect_direction)) continue;
      for (const record of marker.effect_evidence ?? []) {
        if (!['OR', 'RR', 'HR'].includes(record.measure) || record.estimate_allele || record.estimate === undefined) continue;
        if (marker.effect_direction === 'risk' && record.estimate <= 1) problems.push(`${marker.pack}:${marker.rsid} risk allele with ratio ${record.estimate}`);
        if (marker.effect_direction === 'protective' && record.estimate >= 1) problems.push(`${marker.pack}:${marker.rsid} protective allele with ratio ${record.estimate}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('does not call NAT2 rs1041983 slow by itself and states reduced-function direction for NAT2*5/*6/*7 alleles', () => {
    const haplotypeTag = entriesFor('rs1041983')[0];
    expect(haplotypeTag.effect_direction).toBe('context_dependent');
    expect(haplotypeTag.impact).toMatch(/no standalone faster-or-slower acetylation direction/i);
    expect(haplotypeTag.interpretation).toMatch(/synonymous/i);
    expect(haplotypeTag.interpretation).toMatch(/cannot show whether NAT2 activity is faster or slower/i);

    for (const [rsid, allele, star] of [
      ['rs1801280', 'C', 'NAT2*5'],
      ['rs1799930', 'A', 'NAT2*6'],
      ['rs1799931', 'A', 'NAT2*7'],
    ] as const) {
      const marker = entriesFor(rsid)[0];
      expect(marker.effect_allele, rsid).toBe(allele);
      expect(marker.variant_name, rsid).toContain(star);
      expect(marker.impact, rsid).toContain('lower NAT2 acetylation activity');
      expect(marker.interpretation, rsid).toMatch(/slower acetylation and higher same-dose exposure/i);
    }
  });

  it('does not claim the FUT2 A allele lowers vitamin B12 (GWAS: A is associated with higher B12)', () => {
    for (const marker of entriesFor('rs602662')) {
      expect(marker.effect_direction).not.toBe('risk');
      expect(JSON.stringify(marker)).not.toMatch(/lower serum vitamin B12/i);
    }
  });
});
