// ./src/lib/utils/planActions.test.ts
import { describe, expect, it } from 'vitest';
import type { ActionablePlan, TopFinding } from './actionabilityEngine';
import {
  ACTION_DOMAINS,
  actionDomainsForFinding,
  actionsForFinding,
  buildPlanActionItems,
  evidenceMeterLevel,
  groupActionsByDomain,
  canSayWhichWayItPoints,
  groupFindingsByArea,
  isDirectionUnclear,
  reviewConcernFor,
  splitReviewFirst,
} from './planActions';
import { isStatelessDirectionLabel } from './actionabilityEngine';

const rec = (id: string, name: string, linkIds: string[], extra: Record<string, unknown> = {}) => ({
  recommendation_id: id,
  name,
  category: 'food',
  basis_rule_ids: [],
  basis_topic_ids: [],
  basis_marker_ids: linkIds,
  basis_marker_link_ids: linkIds,
  basis_genes: ['GENEA'],
  basis_marker_count: linkIds.length,
  basis_rule_count: 1,
  dna_basis: '',
  why_it_appears: `${name} because of the linked pathway`,
  evidence_level: 'Tier B',
  when_relevant: '',
  conflicts: [],
  ...extra,
});

const plan = {
  labTests: [
    { canonical_id: 'ferritin', name: 'Ferritin', purpose: 'Iron stores', reason: 'r', reason_topics: [], basis_rule_ids: [], basis_marker_ids: ['rs1'], basis_genes: ['HFE'], urgency: 'consider', tier: 'discuss', category: 'Iron' },
    { canonical_id: 'b12', name: 'B12', purpose: 'B12 level', reason: 'r', reason_topics: [], basis_rule_ids: [], basis_marker_ids: ['rs-unrelated'], basis_genes: [], urgency: 'routine', tier: 'optional', category: 'Vitamins' },
  ],
  medicationPathways: [
    { id: 'cyp2c19', label: 'Clopidogrel pathway', direction_label: 'Reduced activation', genes: ['CYP2C19'], detail: 'Ask about alternatives', matchedMarkerCount: 1, matchedMarkerLinkIds: ['link-1'] },
  ],
  conditionEvidence: [
    { id: 'hemochromatosis', label: 'Iron overload pattern', plain_meaning: 'Iron handling signal', matched_marker_link_ids: ['link-1'], genes: ['HFE'], relative_signal_label: 'Higher signal', evidence_label: 'x' },
  ],
  diet: { favorItems: [rec('d1', 'Leafy greens', ['link-1'])], avoidItems: [rec('d2', 'Iron-fortified cereal', ['link-1'])], favor: [], avoid: [] },
  activity: { recommendationItems: [rec('a1', 'Zone-2 base building', ['link-9'], { category: 'activity', kind: 'build' })] },
  supplements: [rec('s1', 'Magnesium glycinate', ['link-1'], { reason: 'Supports relaxation' })],
  supplementAvoid: [rec('s2', 'Iron supplement', ['link-1'], { reason: 'Avoid unless confirmed low' })],
} as unknown as ActionablePlan;

const finding = (overrides: Partial<TopFinding>): TopFinding => ({
  finding_id: 'f', source_marker_ids: [], rsid: 'rs1', gene: 'HFE', link_id: 'link-1', section_name: 'Iron & Blood',
  ...overrides,
} as unknown as TopFinding);

describe('planActions', () => {
  const items = buildPlanActionItems(plan);

  it('tags every action with one of the six domains and keeps the avoid polarity', () => {
    expect(new Set(items.map((item) => item.domain))).toEqual(new Set(ACTION_DOMAINS));
    expect(items.find((item) => item.id === 'diet:avoid:food:limit-iron-fortified-foods')?.polarity).toBe('avoid');
    expect(items.find((item) => item.id === 'supplements:avoid:supplement:limit-iron')?.polarity).toBe('avoid');
    expect(items.find((item) => item.id === 'exercise:do:activity:general')?.polarity).toBe('do');
  });

  it('writes one row per theme for diet, exercise and supplements and keeps the theme provenance', () => {
    const diet = items.filter((item) => item.domain === 'diet');
    expect(diet.map((item) => item.themeId)).toEqual(['food:fiber-and-whole-foods', 'food:limit-iron-fortified-foods']);
    expect(diet[0]).toMatchObject({
      text: 'Eat more fiber-rich plant foods',
      polarity: 'do',
      // The food guide now writes examples as "Group: foods" lines, so match the group name, not the whole line.
      examples: expect.arrayContaining([expect.stringContaining('Leafy greens')]),
      mergedCount: 1,
      markerCount: 1,
      genes: ['GENEA'],
    });
    expect(items.find((item) => item.themeId === 'supplement:magnesium')).toMatchObject({ needsClinician: true });
  });

  it('collapses items that share one finding into one row and keeps the link to the DNA rows', () => {
    const shared = ['link-1', 'link-2', 'link-3', 'link-4'];
    const crowded = {
      ...plan,
      diet: {
        favor: [],
        avoid: [],
        favorItems: [
          rec('f1', 'Fiber-forward foods and minimally processed meals', shared),
          rec('f2', 'Oats, beans, vegetables, and other high-fiber foods', shared),
          rec('f3', 'Fatty fish (salmon, sardines)', shared),
        ],
        avoidItems: [
          rec('a1', 'Alcohol', shared),
          rec('a2', 'Highly refined carbohydrate-heavy meals', shared),
          rec('a3', 'Sugar-sweetened beverages', shared),
        ],
      },
    } as unknown as ActionablePlan;
    const rows = buildPlanActionItems(crowded).filter((item) => item.domain === 'diet');
    expect(rows).toHaveLength(4);
    expect(rows.filter((item) => item.polarity === 'do')).toHaveLength(2);
    expect(rows.filter((item) => item.polarity === 'avoid')).toHaveLength(2);
    expect(rows.every((item) => shared.every((id) => item.markerIds.includes(id)))).toBe(true);
    expect(rows.reduce((total, item) => total + (item.mergedCount ?? 0), 0)).toBe(6);
  });

  it('uses the plan themes when the plan carries them', () => {
    const themed = {
      ...plan,
      diet: {
        ...(plan as unknown as { diet: object }).diet,
        themes: [{
          theme_id: 'food:custom', category: 'food', polarity: 'watch', headline: 'Ask about X', summary: 'Why.',
          examples: ['One', 'Two'], evidence_level: 'Higher evidence', basis_marker_count: 2, basis_genes: ['G1'],
          basis_marker_ids: ['rs9'], basis_marker_link_ids: ['link-9'], merged_recommendation_ids: ['food:one', 'food:two'],
          merged_names: ['One', 'Two'], conflicts: [], needs_clinician: true,
        }],
      },
    } as unknown as ActionablePlan;
    const row = buildPlanActionItems(themed).find((item) => item.domain === 'diet');
    expect(row).toMatchObject({
      id: 'diet:discuss:food:custom',
      polarity: 'discuss',
      text: 'Ask about X',
      detail: 'Why.',
      mergedCount: 2,
      needsClinician: true,
    });
    expect(row?.markerIds).toEqual(['link-9', 'rs9']);
  });

  it('writes a test row with a plain name and plain words for its tier, and keeps the raw tier for sorting', () => {
    const ferritin = items.find((item) => item.id === 'tests:ferritin');
    expect(ferritin?.text).toBe('Ferritin blood test (iron stores)');
    expect(ferritin?.evidence).toBe('discuss');
    expect(ferritin?.evidenceText).toBe('Bring this up at a routine visit');
    const b12 = items.find((item) => item.id === 'tests:b12');
    expect(b12?.evidenceText).toBe('Optional, or if you have symptoms');
    expect(b12?.polarity).toBe('do');
    // Only labs get a plain tier line; the other areas keep the evidence text they always had.
    expect(items.find((item) => item.domain === 'medicines')?.evidenceText).toBeUndefined();
  });

  it('routes confirmation-bound domains to discuss', () => {
    expect(items.find((item) => item.domain === 'medicines')?.polarity).toBe('discuss');
    expect(items.find((item) => item.id === 'tests:ferritin')?.polarity).toBe('discuss');
  });

  it('groups by domain with every domain present', () => {
    const grouped = groupActionsByDomain(items);
    expect(Object.keys(grouped)).toEqual([...ACTION_DOMAINS]);
    expect(grouped.diet).toHaveLength(2);
  });

  it('links actions to a finding by link id or rsid, not by gene guesses', () => {
    const linked = actionsForFinding(items, finding({}));
    expect(linked.map((item) => item.id)).toContain('tests:ferritin');
    expect(linked.map((item) => item.id)).toContain('medicines:cyp2c19');
    expect(linked.map((item) => item.id)).not.toContain('tests:b12');
    expect(linked.map((item) => item.id)).not.toContain('exercise:do:activity:general');
    expect(actionDomainsForFinding(items, finding({}))).toEqual(['tests', 'medicines', 'conditions', 'diet', 'supplements']);
  });

  it('matches through retained source marker ids for merged findings', () => {
    const merged = finding({ link_id: 'other', rsid: 'rsX', source_marker_ids: ['link-9'] });
    expect(actionsForFinding(items, merged).map((item) => item.id)).toEqual(['exercise:do:activity:general']);
  });

  it('groups ranked findings by area and preserves global rank', () => {
    const groups = groupFindingsByArea([
      finding({ finding_id: '1', section_name: 'Iron & Blood' }),
      finding({ finding_id: '2', section_name: 'Sleep' }),
      finding({ finding_id: '3', section_name: 'Iron & Blood' }),
    ]);
    expect(groups.map((group) => group.label)).toEqual(['Iron & Blood', 'Sleep']);
    expect(groups[0].findings.map((row) => row.rank)).toEqual([1, 3]);
    expect(groupFindingsByArea([finding({}), finding({}), finding({})], 2).flatMap((g) => g.findings)).toHaveLength(2);
  });

  it('scores the evidence meter from the best tier band', () => {
    expect(evidenceMeterLevel(['C_x', 'A_clinical_actionable'])).toBe(4);
    expect(evidenceMeterLevel(['D_research'])).toBe(1);
    expect(evidenceMeterLevel(['E_boundary', ''])).toBe(0);
    expect(evidenceMeterLevel([])).toBe(0);
  });

  it('numbers grouped rows in on-screen reading order while keeping the engine rank', () => {
    const groups = groupFindingsByArea([
      finding({ finding_id: '1', section_name: 'Iron & Blood' }),
      finding({ finding_id: '2', section_name: 'Sleep' }),
      finding({ finding_id: '3', section_name: 'Sleep' }),
      finding({ finding_id: '4', section_name: 'Iron & Blood' }),
      finding({ finding_id: '5', section_name: 'Heart' }),
    ]);
    const reading = groups.flatMap((group) => group.findings);
    expect(reading.map((row) => row.finding.finding_id)).toEqual(['1', '4', '2', '3', '5']);
    expect(reading.map((row) => row.position)).toEqual([1, 2, 3, 4, 5]);
    expect(reading.map((row) => row.rank)).toEqual([1, 4, 2, 3, 5]);
  });

  describe('which way a finding points', () => {
    const point = (direction_label: string, extra: Partial<TopFinding> = {}) =>
      finding({
        direction_label,
        priority_urgency: 'research',
        priority_tone: 'info',
        clinical_confirmation_required: false,
        ...extra,
      } as Partial<TopFinding>);

    it('shares the engine predicate for stateless labels and adds trait and context labels', () => {
      for (const label of ['Direction not established', 'Direction incomplete', 'Direction incomplete from these markers']) {
        expect(isStatelessDirectionLabel(label)).toBe(true);
        expect(isDirectionUnclear(label)).toBe(true);
      }
      expect(isStatelessDirectionLabel('Trait-associated')).toBe(false);
      expect(isDirectionUnclear('Trait-associated')).toBe(true);
      expect(isDirectionUnclear('Direction varies by context')).toBe(true);
      for (const label of [
        'Reduced-function component',
        'Increased-function component',
        'Possible sensitivity signal',
        'Lower-dose requirement tendency',
        'Higher outcome association in studies',
        'Mixed reduced-/increased-function components',
      ]) {
        expect(isDirectionUnclear(label)).toBe(false);
      }
    });

    it('sends every unclear row to the second group, including clinical and medication ones', () => {
      for (const label of ['Direction incomplete', 'Direction not established', 'Direction varies by context', 'Trait-associated']) {
        expect(canSayWhichWayItPoints(point(label))).toBe(false);
        expect(canSayWhichWayItPoints(point(label, { priority_urgency: 'safety', priority_tone: 'danger' }))).toBe(false);
        expect(canSayWhichWayItPoints(point(label, { priority_urgency: 'clinical', clinical_confirmation_required: true }))).toBe(false);
      }
      expect(canSayWhichWayItPoints(point('Higher outcome association in studies'))).toBe(true);
      expect(canSayWhichWayItPoints(point('Possible sensitivity signal', { priority_urgency: 'safety' }))).toBe(true);
    });

    it('never draws an unclear, non-clinical finding with the high-concern accent', () => {
      expect(reviewConcernFor(point('Direction not established', { priority_tone: 'danger' }))).toBe('low');
      expect(reviewConcernFor(point('Trait-associated', { priority_tone: 'warning' }))).toBe('low');
      expect(reviewConcernFor(point('Reduced-function component', { priority_tone: 'danger' }))).toBe('high');
      expect(reviewConcernFor(point('Reduced-function component', { priority_tone: 'warning' }))).toBe('moderate');
      expect(reviewConcernFor(point('Reduced-function component', { priority_tone: 'info' }))).toBe('low');
      expect(reviewConcernFor(point('Direction incomplete', { priority_urgency: 'clinical', priority_tone: 'danger' }))).toBe('low');
    });

    it('splits the ranked list without dropping anything and numbers rows continuously', () => {
      const list = [
        point('Direction not established', { finding_id: 'a', section_name: 'Blood' }),
        point('Higher outcome association in studies', { finding_id: 'b', section_name: 'Heart' }),
        point('Trait-associated', { finding_id: 'c', section_name: 'Blood' }),
        point('Reduced-function component', { finding_id: 'd', section_name: 'Medicines' }),
        point('Direction incomplete', { finding_id: 'e', section_name: 'Heart', priority_urgency: 'safety' }),
      ];
      const split = splitReviewFirst(list);
      expect(split.mainCount).toBe(2);
      expect(split.unclearCount).toBe(3);
      const main = split.main.flatMap((group) => group.findings);
      const unclear = split.unclear.flatMap((group) => group.findings);
      expect(main.map((row) => row.finding.finding_id)).toEqual(['b', 'd']);
      expect(unclear.map((row) => row.finding.finding_id)).toEqual(['a', 'c', 'e']);
      expect(main.length + unclear.length).toBe(list.length);
      expect([...main, ...unclear].map((row) => row.position)).toEqual([1, 2, 3, 4, 5]);
      expect(main.map((row) => row.rank)).toEqual([2, 4]);
    });

    it('shows fewer rows when fewer qualify and respects the overall limit', () => {
      const unclearOnly = [point('Direction not established', { finding_id: 'x' }), point('Trait-associated', { finding_id: 'y' })];
      const none = splitReviewFirst(unclearOnly);
      expect(none.mainCount).toBe(0);
      expect(none.main).toEqual([]);
      expect(none.unclearCount).toBe(2);
      const many = Array.from({ length: 12 }, (_, index) => point('Reduced-function component', { finding_id: `m${index}` }));
      const limited = splitReviewFirst(many, 9);
      expect(limited.mainCount + limited.unclearCount).toBe(9);
    });
  });
});
