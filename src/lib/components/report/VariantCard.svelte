<!-- ./src/lib/components/report/VariantCard.svelte -->
<script lang="ts">
  import type { EvaluatedMarker, SeverityClass, EnrichedSource } from '../../types/genomics';
  import EvidenceBadge from './EvidenceBadge.svelte';
  import EffectDirectionBadge from './EffectDirectionBadge.svelte';
  import ContextSummary from './ContextSummary.svelte';
  import SourcesList from './SourcesList.svelte';
  import LinkedConditionsPanel from './LinkedConditionsPanel.svelte';
  import ConfirmWithList from './ConfirmWithList.svelte';
  import Tooltip from '../common/Tooltip.svelte';
  import { getEffectCount, getEffectAllele, isCallableGenotype } from '../../utils/genotype';
  import { getClaimFrame, getSeverityInfo } from '../../utils/evidence';
  import { plainReviewHeadline } from '../../utils/plainReviewCopy';
  import { getCompactSimpleReviewAction, getLaypersonTranslation, getSimpleFindingCopy, getSimpleFindingTitle, getReportEffectDirection } from '../../utils/layperson';
  import {
    clinicalStateLabel,
    inheritanceModelLabel,
    interpretationClassLabel,
    normalizeFindingSemantics,
  } from '../../utils/findingSemantics';
  import {
    callabilityExplanation,
    callabilityStateForResult,
    callabilityStateLabel,
    orientationStateForResult,
    orientationStateLabel,
  } from '../../utils/callability';
  import type { VariantNavTarget } from '../../constants/traitCategories';

  interface Props {
    marker: EvaluatedMarker;
    viewMode: "simple" | "clinical" | "compare";
    onExploreResearch?: (rsid: string) => void;
    highlightRsid?: string;
    onNavigateToVariant?: (rsid: string, target: VariantNavTarget) => void;
    relatedMarkerCount?: number;
    showSharedInterpretationNote?: boolean;
    onOpenContext?: () => void;
  }

  let {
    marker,
    viewMode,
    onExploreResearch,
    highlightRsid = "",
    onNavigateToVariant,
    relatedMarkerCount = 1,
    showSharedInterpretationNote = false,
    onOpenContext,
  }: Props = $props();

  let effectCount = $derived(getEffectCount(marker));
  let effectAllele = $derived(getEffectAllele(marker));
  let severity = $derived(getSeverityInfo(marker.severity_class as SeverityClass));
  let laypersonTranslation = $derived(getLaypersonTranslation(marker));
  let simpleCopy = $derived(getSimpleFindingCopy(marker, laypersonTranslation));
  let reportEffectDirection = $derived(getReportEffectDirection(marker, laypersonTranslation));
  // Subject first and short: "Higher in studies — <long topic>" reads as "<Topic>: higher in studies".
  let simpleFindingTitle = $derived(
    plainReviewHeadline({
      plain_title: simpleCopy.plain_title || getSimpleFindingTitle(laypersonTranslation.simpleImpact),
      gene: marker.gene,
      direction_label: simpleCopy.direction_label,
    }),
  );
  let findingSemantics = $derived(normalizeFindingSemantics(marker));
  let showSimpleDirection = $derived(
    simpleCopy.direction_label !== ''
      && !simpleFindingTitle.toLowerCase().includes(simpleCopy.direction_label.toLowerCase()),
  );
  let benefitsFromContext = $derived(
    marker.severity_class === 'context_dependent' || marker.effect_direction === 'context_dependent',
  );
  let hasCallableGenotype = $derived(isCallableGenotype(marker.user_genotype));
  let callabilityState = $derived(
    marker.callability_state || callabilityStateForResult(marker.variant_type, marker.assertion_status),
  );
  let orientationState = $derived(
    marker.orientation_state || orientationStateForResult(marker.assertion_status, marker.requires_orientation_verification),
  );

  /** True when the variant was actually detected (not benign / no_data) */
  let isActiveFindings = $derived(
    marker.severity_class !== "benign" && marker.severity_class !== "no_data"
  );
  let isHighlighted = $derived(
    highlightRsid !== "" && marker.rsid.toLowerCase() === highlightRsid.toLowerCase()
  );

  function cardAccessibleName(): string {
    if (viewMode === 'simple') return simpleFindingTitle;
    return `${marker.gene}${marker.variant_name ? ` ${marker.variant_name}` : ''}`;
  }

  function clinvarClass(sig: string): string {
    const s = sig.toLowerCase();
    if (s.includes('likely pathogenic')) return 'likely-pathogenic';
    if (s.includes('pathogenic')) return 'pathogenic';
    if (s.includes('benign')) return 'benign';
    if (s.includes('uncertain')) return 'uncertain';
    return 'other';
  }

  function isHighPriorityClinvar(sig: string): boolean {
    const s = sig.toLowerCase();
    return s.includes('pathogenic') || s.includes('risk factor') || s.includes('conflicting');
  }

  function formatAf(af: number): string {
    if (af < 0.0001) return `${(af * 100).toFixed(4)}%`;
    if (af < 0.01) return `${(af * 100).toFixed(3)}%`;
    return `${(af * 100).toFixed(2)}%`;
  }

  function formatPvalue(p: number): string {
    if (p < 1e-300) return '<10⁻³⁰⁰';
    const exp = Math.floor(Math.log10(p));
    const base = p / Math.pow(10, exp);
    return `${base.toFixed(1)}×10${exp < 0 ? '⁻' : ''}${Math.abs(exp)}`;
  }

</script>

<article
  id="variant-{marker.rsid.toLowerCase()}"
  class="marker-card {severity.cssClass}"
  class:marker-card-collapsed={!isActiveFindings}
  class:marker-card-highlight={isHighlighted}
  aria-label={cardAccessibleName()}
>
  <!-- Header row: a plain-language title in Simple mode; technical identity stays below. -->
  <div class="marker-top">
    {#if viewMode === 'simple'}
      <h5 class="gene-label simple-finding-title">
        <strong>{simpleFindingTitle}</strong>
      </h5>
    {:else}
      <h5 class="gene-label">
        <strong>{marker.gene}</strong>
        {#if marker.variant_name}
          <span class="variant-sub">({marker.variant_name})</span>
        {/if}
        <span class="rsid-sub">
          {marker.rsid}
          {#if hasCallableGenotype}
            <span class="nav-links no-print">
              <button type="button" class="research-explore-link" aria-label="Open on genome map" onclick={() => onNavigateToVariant?.(marker.rsid, "map")}>🗺️</button>
              <button type="button" class="research-explore-link" aria-label="Open in raw browser" onclick={() => onNavigateToVariant?.(marker.rsid, "browser")}>🔍</button>
              <button
                type="button"
                class="research-explore-link"
                onclick={() => onExploreResearch?.(marker.rsid)}
                aria-label="Search enriched vector research"
              >
                🔬
              </button>
            </span>
          {/if}
        </span>
        </h5>
      {/if}
    <div class="marker-meta">
      <EvidenceBadge tier={marker.evidence_tier} simple={viewMode === 'simple'} />
      {#if (marker.context_tags && marker.context_tags.length > 0) || (marker.sex_scope && marker.sex_scope !== 'all')}
        <ContextSummary contextTags={marker.context_tags} scope={marker.sex_scope} maxVisible={1} />
      {/if}
      {#if viewMode === 'simple'}
        <span class="marker-severity-label simple-severity-label" title={severity.plainLabel}>
          <span class="severity-glyph" aria-hidden="true">{severity.glyph}</span>
          <span class="visually-hidden">{severity.plainLabel}</span>
        </span>
        {#if showSimpleDirection}
          <span class="simple-direction-label">{simpleCopy.direction_label}</span>
        {/if}
        {#if relatedMarkerCount > 1}
          <span class="related-finding-count">{relatedMarkerCount} related DNA findings</span>
        {/if}
      {/if}
    </div>
  </div>

  <!-- Clinical status row keeps the full DNA call visible; Simple keeps raw calls in technical details. -->
  {#if viewMode !== 'simple'}
    <div class="marker-middle">
      <span class="genotype-val">Your Result: <strong>{marker.user_genotype}</strong></span>
      <span class="marker-severity-label">
        <span class="severity-glyph" aria-hidden="true">{severity.glyph}</span>
        {severity.label}
        {#if effectCount > 0 && isActiveFindings}
          <span class="allele-detail">({effectCount}× {effectAllele})</span>
        {/if}
      </span>
    </div>
  {/if}

  {#if isActiveFindings}
    <!-- Simple mode keeps the primary explanation concise; Clinical/Compare retain the full evidence framing. -->
    {#if viewMode !== 'simple'}
      <div class="severity-explainer">
        {severity.description}
      </div>
    {/if}
    {#if viewMode !== 'simple'}
      <details class="claim-details">
        <summary>Evidence boundary</summary>
        <div class="claim-frame" role="note">
          {getClaimFrame(marker.evidence_tier, marker.clinical_confirmation_required === true, marker.interpretation_allowed)}
        </div>
        {#if marker.clinical_confirmation_required || marker.severity_class === 'confirmation_required'}
          <p class="claim-detail-note">Consumer-array results may need clinical-laboratory confirmation before guiding care.</p>
        {/if}
        {#if marker.raw_dna_limitation}
          <p class="claim-detail-note">{marker.raw_dna_limitation}</p>
        {/if}
        {#if marker.do_not_claim.length > 0}
          <ul class="claim-limit-list">
            {#each marker.do_not_claim as item, i (i)}
              <li>{item}</li>
            {/each}
          </ul>
        {/if}
      </details>
    {/if}

    <div class="marker-body">
      <!-- Direction badge: only when variant IS detected -->
      {#if marker.effect_direction && viewMode !== 'simple'}
        <EffectDirectionBadge direction={reportEffectDirection} />
      {/if}

      <!-- Reference DB enrichment chips (clinical + dual view only) -->
      {#if viewMode !== 'simple' && (marker.clinvar_significance || marker.population_rarity || marker.gwas_top_trait || marker.pharmgkb || marker.clingen || marker.mane)}
        <div class="enrichment-row">
          {#if marker.clinvar_significance}
            {#if isHighPriorityClinvar(marker.clinvar_significance)}
              <Tooltip label="ClinVar classification" description={marker.clinvar_conditions || 'A local clinical-variant database annotation; review status and conditions are shown in Clinical details.'}>
                <span class="clinvar-chip clinvar-{clinvarClass(marker.clinvar_significance)}">
                  🏛️ ClinVar: {marker.clinvar_significance}
                  {#if marker.clinvar_review_status}
                    <span class="review-status">({marker.clinvar_review_status})</span>
                  {/if}
                </span>
              </Tooltip>
            {:else}
              <details class="clinvar-low-priority-detail">
                <summary class="enrichment-detail-summary">
                  <span>🏛️ ClinVar (VUS/Benign)</span>
                </summary>
                <div class="enrichment-detail-body">
                  <Tooltip label="ClinVar classification" description={marker.clinvar_conditions || 'A local clinical-variant database annotation; review status and conditions are shown in Clinical details.'}>
                    <span class="clinvar-chip clinvar-{clinvarClass(marker.clinvar_significance)}">
                      🏛️ ClinVar: {marker.clinvar_significance}
                      {#if marker.clinvar_review_status}
                        <span class="review-status">({marker.clinvar_review_status})</span>
                      {/if}
                    </span>
                  </Tooltip>
                </div>
              </details>
            {/if}
          {/if}
          {#if marker.population_rarity && marker.population_af != null}
            <Tooltip label="gnomAD population frequency" description="How often this allele appears in the gnomAD reference population. This is not the chance it will cause a condition or your personal risk.">
              <span class="population-chip">
                🌍 {marker.population_rarity}; frequency {formatAf(marker.population_af)}
              </span>
            </Tooltip>
          {/if}
          {#if marker.pharmgkb}
            <Tooltip label="PharmGKB medication context" description={marker.pharmgkb.phenotype || 'A medication-response annotation that requires the complete clinical PGx context.'}>
              <span class="pharmgkb-chip">
                💊 PharmGKB PGx: Level {marker.pharmgkb.evidence_level} ({marker.pharmgkb.drug})
              </span>
            </Tooltip>
          {/if}
          {#if marker.clingen}
            <Tooltip label="ClinGen classification" description={marker.clingen.disease_label || 'A gene-validity annotation from the local ClinGen catalog.'}>
              <span class="clingen-chip">
                🧬 ClinGen: {marker.clingen.classification}
              </span>
            </Tooltip>
          {/if}
          {#if marker.mane}
            <Tooltip label="MANE transcript" description={`MANE status: ${marker.mane.mane_status}`}>
              <span class="mane-chip">
                🧬 MANE: {marker.mane.refseq_transcript}
              </span>
            </Tooltip>
          {/if}
        </div>
      {/if}

      {#if viewMode === 'simple' && marker.population_rarity && marker.population_af != null}
        <div class="enrichment-row simple-population-row">
          <Tooltip label="gnomAD population frequency" description="How often this allele appears in the gnomAD reference population. This is not the chance it will cause a condition or your personal risk.">
            <span class="population-chip">
              🌍 gnomAD: {marker.population_rarity}; frequency {formatAf(marker.population_af)}
            </span>
          </Tooltip>
        </div>
      {/if}

      <LinkedConditionsPanel
        associations={marker.gwas_associations}
        genotype={marker.normalized_genotype || marker.user_genotype}
        alleleSet={marker.expected_plus_alleles}
        compact={viewMode === 'simple'}
      />

      <!-- GWAS context (collapsed by default, expand on click) -->
      {#if viewMode !== 'simple' && marker.gwas_top_trait && marker.gwas_best_pvalue != null && marker.gwas_best_pvalue < 1e-5}
        <details class="gwas-detail">
          <summary>📊 GWAS Association</summary>
          <div class="gwas-body">
            <strong>Top trait:</strong> {marker.gwas_top_trait}<br/>
            <strong>Best p-value:</strong> {formatPvalue(marker.gwas_best_pvalue)}
            {#if marker.gwas_association_count}
              <span class="gwas-count">({marker.gwas_association_count} catalog associations)</span>
            {/if}
            {#if marker.gwas_associations?.length}
              <ul class="gwas-records">
                {#each marker.gwas_associations as association, i (`${marker.rsid}:gwas:${i}`)}
                  <li>
                    <strong>{association.trait_name || association.mapped_trait || "Catalog trait"}</strong>
                    {#if association.pvalue != null} · p={formatPvalue(association.pvalue)}{/if}
                    {#if association.first_author} · {association.first_author}{/if}
                    {#if association.study_date} ({association.study_date}){/if}
                    {#if association.study_title}<div>{association.study_title}</div>{/if}
                    {#if association.initial_sample_size}<div>Initial sample: {association.initial_sample_size}</div>{/if}
                    {#if association.replication_sample_size}<div>Replication sample: {association.replication_sample_size}</div>{/if}
                    {#if association.effect_estimate_text}<div>Reported effect: {association.effect_estimate_text}{#if association.confidence_interval} · 95% CI {association.confidence_interval}{/if}</div>{/if}
                    {#if association.reported_risk_allele}<div>Catalog-reported allele: {association.reported_risk_allele}{#if association.risk_allele_frequency} · frequency {association.risk_allele_frequency}{/if}</div>{/if}
                    {#if association.mapped_gene}<div>Mapped gene: {association.mapped_gene}</div>{/if}
                    <div class="gwas-links">
                      {#if association.source_url}<a href={association.source_url} target="_blank" rel="noreferrer">GWAS Catalog study</a>{/if}
                      {#if association.pubmed_url}<a href={association.pubmed_url} target="_blank" rel="noreferrer">PubMed</a>{/if}
                    </div>
                  </li>
                {/each}
              </ul>
              <p class="gwas-disclaimer">Population study associations only. Catalog-reported alleles are not aligned to this profile’s calls and do not estimate personal risk.</p>
            {/if}
          </div>
        </details>
      {/if}

      {#if viewMode === 'simple'}
        <div class="simple-finding-summary">
          <p class="simple-finding-text">
            <span class="simple-copy-field simple-copy-signal layperson-text">{simpleCopy.signal}</span>
            {#if simpleCopy.why_it_matters && simpleCopy.why_it_matters !== simpleCopy.signal}
              <span class="simple-copy-field layperson-text"> {simpleCopy.why_it_matters}</span>
            {/if}
          </p>
          <div class="simple-next-step">
            <strong>Next step</strong>
            <span>{getCompactSimpleReviewAction(simpleCopy.review_action)}</span>
          </div>
          {#if benefitsFromContext && onOpenContext}
            <button type="button" class="btn btn-secondary btn-sm simple-add-context" onclick={() => onOpenContext?.()}>
              Add diet, medications, or habits to refine this
            </button>
          {/if}
        </div>
        {#if hasCallableGenotype}
          <ConfirmWithList confirmWith={marker.confirm_with} />
        {/if}
        {#if callabilityState !== 'callable'}
          <div class="simple-callability-note" role="note">
            <strong>Evaluation status</strong>
            <span>{callabilityExplanation(callabilityState)}</span>
          </div>
        {/if}

        <!-- Secondary catalog context remains available in compact disclosures. -->
        <div class="simple-card-disclosures">
          <details class="simple-details">
            <summary>Marker-specific interpretation</summary>
            {#if marker.interpretation_allowed && hasCallableGenotype && marker.interpretation?.trim()}
              <p>{marker.interpretation}</p>
              <p class="simple-direction-note">
                This wording comes from the marker's curated interpretation. If it does not explicitly state a higher/lower or increased/reduced effect, direction is not established here. DNA does not measure current hormone, nutrient, immune, or pathway levels.
              </p>
            {:else}
              <p>A marker-specific effect was not evaluated for this DNA call, so this report cannot assign a higher or lower direction.</p>
            {/if}
          </details>
          <details class="technical-details">
            <summary>Technical data</summary>
            <dl>
              <div><dt>Gene / marker</dt><dd>{marker.gene} · {marker.rsid}</dd></div>
              <div><dt>DNA call</dt><dd>{marker.user_genotype}</dd></div>
              <div><dt>Callability</dt><dd>{callabilityStateLabel(callabilityState)}</dd></div>
              <div><dt>Orientation</dt><dd>{orientationStateLabel(orientationState)}</dd></div>
              <div><dt>Evidence tier</dt><dd>{marker.evidence_tier}</dd></div>
              {#if findingSemantics.condition_label}
                <div><dt>Condition / topic</dt><dd>{findingSemantics.condition_label}</dd></div>
              {/if}
              <div><dt>Interpretation</dt><dd>{interpretationClassLabel(findingSemantics.interpretation_class)}</dd></div>
              <div><dt>Inheritance</dt><dd>{inheritanceModelLabel(findingSemantics.inheritance_model)}</dd></div>
              <div><dt>Clinical state</dt><dd>{clinicalStateLabel(findingSemantics.clinical_state)}</dd></div>
              <div><dt>Claim boundary</dt><dd>{getClaimFrame(marker.evidence_tier, marker.clinical_confirmation_required === true, marker.interpretation_allowed)}</dd></div>
              {#if marker.clinvar_significance}
                <div>
                  <dt>Clinical catalog</dt>
                  <dd>
                    {marker.clinvar_significance}
                    {#if marker.clinvar_review_status} · {marker.clinvar_review_status}{/if}
                    {#if marker.clinvar_conditions} · {marker.clinvar_conditions}{/if}
                  </dd>
                </div>
              {/if}
              {#if marker.population_rarity}
                <div>
                  <dt>Population context</dt>
                  <dd>
                    {marker.population_rarity}
                    {#if marker.population_af != null} ({formatAf(marker.population_af)}){/if}
                  </dd>
                </div>
              {/if}
            </dl>
          </details>
            {#if hasCallableGenotype}
            <SourcesList sources={marker.sources} dbSources={marker.db_enriched_sources} />
          {/if}
        </div>
      {:else}
        <div class="impact-section">
          <strong>What this gene does:</strong>
          {#if viewMode === "clinical"}
            <span class="clinical-text">{marker.impact}</span>
          {:else}
            <span class="layperson-text">{laypersonTranslation.simpleImpact}</span>
          {/if}
        </div>

        <div class="interpretation-section">
          <strong>What your result means:</strong>
          {#if viewMode === "clinical"}
            <span class="clinical-text">{marker.interpretation}</span>
          {:else}
            <span class="layperson-text">{laypersonTranslation.simpleMeaning}</span>
          {/if}
        </div>

        {#if viewMode !== "clinical"}
          <details class="clinical-wording">
            <summary>Clinical wording</summary>
            <p class="clinical-text"><strong>Gene:</strong> {marker.impact}</p>
            <p class="clinical-text">
              <strong>Result:</strong>
              {showSharedInterpretationNote ? "Shared pathway context is shown once above." : marker.interpretation}
            </p>
          </details>
        {/if}

        {#if hasCallableGenotype}
          <ConfirmWithList confirmWith={marker.confirm_with} />
          <SourcesList sources={marker.sources} dbSources={marker.db_enriched_sources} />
        {/if}
      {/if}
    </div>
  {/if}
</article>

<style>
  .simple-add-context {
    grid-column: 1 / -1;
    justify-self: start;
    margin-top: 0.35rem;
  }

  .research-explore-link {
    background: transparent;
    border: none;
    cursor: pointer;
    font-size: 0.8rem;
    padding: 0 4px;
    min-width: 44px;
    min-height: 44px;
    margin-left: 4px;
    opacity: 0.6;
    transition: opacity 0.2s, transform 0.2s;
    vertical-align: middle;
  }

  .simple-finding-title {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .marker-card .gene-label {
    margin: 0;
  }

  .simple-finding-title strong {
    color: var(--text-primary);
    font-size: 0.95rem;
    line-height: 1.3;
  }

  .research-explore-link:hover {
    opacity: 1;
    transform: scale(1.2);
  }

  .nav-links {
    display: inline-flex;
    gap: 2px;
    margin-left: 4px;
  }

  :global(.marker-card-highlight) {
    outline: 2px solid var(--status-info-text);
    outline-offset: 2px;
    box-shadow: 0 0 0 4px var(--status-info-border);
  }

  .claim-frame {
    margin: 0.45rem 0 0.7rem;
    padding: 0.45rem 0.6rem;
    border-left: 3px solid var(--report-claim-border);
    background: var(--report-claim-bg);
    color: var(--text-secondary);
    font-size: 0.75rem;
    line-height: 1.4;
  }

  .claim-context {
    margin: 0.45rem 0 0;
    color: var(--text-secondary);
    font-size: 0.75rem;
    line-height: 1.4;
  }

  .claim-details {
    margin: 0.15rem 0 0.35rem;
    color: var(--text-secondary);
    font-size: 0.72rem;
  }

  .claim-details summary {
    width: fit-content;
    max-width: 100%;
    color: var(--text-secondary);
    cursor: pointer;
    font-weight: 700;
    line-height: 1.35;
  }

  .claim-details summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
    border-radius: 0.25rem;
  }

  .claim-details[open] summary {
    color: var(--text-primary);
  }

  .claim-details .claim-frame {
    margin-bottom: 0;
  }

  .claim-detail-note {
    margin: 0.45rem 0 0;
    color: var(--text-secondary);
    line-height: 1.4;
  }

  .claim-limit-list {
    margin: 0.45rem 0 0;
    padding-left: 1.1rem;
    color: var(--text-secondary);
  }

  /* Reference enrichment chips */
  .enrichment-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin: 0.5rem 0 0.75rem;
  }

  .clinvar-low-priority-detail {
    margin-top: 0.2rem;
  }

  .enrichment-detail-summary {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--text-secondary);
    cursor: pointer;
    font-size: 0.72rem;
    list-style: none;
  }

  .enrichment-detail-summary::-webkit-details-marker {
    display: none;
  }

  .enrichment-detail-body {
    margin-top: 0.25rem;
  }

  .clinvar-chip, .population-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .clinvar-pathogenic {
    background: var(--status-danger-bg);
    color: var(--status-danger-strong-text);
    border: 1px solid var(--status-danger-border);
  }
  .clinvar-likely-pathogenic {
    background: var(--status-warning-bg);
    color: var(--status-warning-text);
    border: 1px solid var(--status-warning-border);
  }
  .clinvar-benign {
    background: var(--status-success-bg);
    color: var(--status-success-text);
    border: 1px solid var(--status-success-border);
  }
  .clinvar-uncertain {
    background: var(--status-accent-bg);
    color: var(--status-accent-text);
    border: 1px solid var(--status-accent-border);
  }
  .clinvar-other {
    background: var(--report-severity-neutral-bg);
    color: var(--report-severity-neutral-text);
    border: 1px solid var(--report-severity-neutral-border);
  }

  .review-status { opacity: 0.75; font-weight: 400; font-size: 0.68rem; }

  .population-chip {
    background: var(--status-info-soft-bg);
    color: var(--status-info-soft-text);
    border: 1px solid var(--status-info-soft-border);
  }

  .pharmgkb-chip,
  .clingen-chip,
  .mane-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.15rem 0.4rem;
    border-radius: 4px;
    font-size: 0.75rem;
  }

  .pharmgkb-chip {
    background: var(--status-info-bg);
    color: var(--status-info-text);
    border: 1px solid var(--status-info-border);
  }

  .clingen-chip {
    background: var(--status-accent-bg);
    color: var(--status-accent-text);
    border: 1px solid var(--status-accent-border);
  }

  .mane-chip {
    background: var(--status-success-bg);
    color: var(--status-success-text);
    border: 1px solid var(--status-success-border);
  }

  .gwas-detail {
    margin: 0.4rem 0;
    padding: 0.3rem 0.5rem;
    background: var(--report-explainer-bg);
    border: 1px solid var(--report-explainer-border);
    border-radius: 6px;
    font-size: 0.75rem;
  }
  .gwas-detail summary {
    cursor: pointer;
    font-weight: 600;
    color: var(--status-accent-text);
    user-select: none;
    list-style: none;
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }
  .gwas-detail summary::-webkit-details-marker { display: none; }
  .gwas-body {
    padding: 0.4rem 0 0.1rem 0.25rem;
    line-height: 1.6;
    color: var(--text-secondary);
  }
  .gwas-count { opacity: 0.7; font-size: 0.7rem; margin-left: 0.3rem; }
  .gwas-records { margin: 0.45rem 0 0; padding-left: 1.1rem; }
  .gwas-records li { margin: 0.45rem 0; }
  .gwas-links { display: flex; gap: 0.7rem; }
  .gwas-links a { color: var(--status-accent-text); }
  .gwas-disclaimer { margin: 0.45rem 0 0; font-size: 0.7rem; }

  .simple-finding-summary {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.1rem 0;
    color: var(--text-primary);
    font-size: 0.82rem;
    line-height: 1.5;
  }

  .simple-copy-field {
    display: inline;
  }

  .simple-finding-text {
    margin: 0;
    color: var(--text-secondary);
    overflow-wrap: anywhere;
  }

  .simple-copy-evidence,
  .simple-direction-label {
    color: var(--status-accent-text);
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .simple-copy-evidence {
    align-self: start;
    color: var(--text-muted);
    font-size: 0.64rem;
    letter-spacing: 0.04em;
    text-transform: none;
  }

  .simple-direction-label {
    align-self: start;
    padding: 0.18rem 0.42rem;
    border: 1px solid var(--status-accent-soft-border);
    border-radius: 999px;
    color: var(--status-accent-soft-text);
    font-size: 0.66rem;
    letter-spacing: 0.01em;
    text-transform: none;
  }

  .simple-next-step {
    display: flex;
    min-width: 0;
    gap: 0.4rem;
    color: var(--text-secondary);
  }

  .simple-next-step strong {
    flex: 0 0 auto;
    color: var(--status-success-text);
  }

  .simple-next-step span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .simple-callability-note {
    display: flex;
    min-width: 0;
    gap: 0.4rem;
    color: var(--text-secondary);
    font-size: 0.76rem;
  }

  .simple-callability-note strong {
    flex: 0 0 auto;
    color: var(--status-warning-text);
  }

  .clinical-wording {
    color: var(--text-secondary);
    font-size: 0.76rem;
  }

  .clinical-wording summary {
    width: fit-content;
    cursor: pointer;
    font-weight: 700;
  }

  .clinical-wording summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
    border-radius: 0.25rem;
  }

  .clinical-wording p {
    margin: 0.35rem 0 0;
  }

  .simple-callability-note span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .genotype-info-icon {
    font-size: 0.72rem;
    opacity: 0.6;
    margin-left: 4px;
    cursor: help;
    user-select: none;
  }

  .simple-severity-label {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    line-height: 1.35;
  }

  .simple-severity-label .severity-glyph {
    flex: 0 0 auto;
    font-size: 0.74rem;
  }

  .related-finding-count {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
    padding: 0.18rem 0.42rem;
    border: 1px solid var(--border-color);
    border-radius: 999px;
    color: var(--text-secondary);
    font-size: 0.68rem;
    font-weight: 700;
    line-height: 1.3;
  }

  .simple-details {
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.72rem;
  }

  .simple-details summary {
    display: flex;
    min-height: 2rem;
    align-items: center;
    width: fit-content;
    max-width: 100%;
    cursor: pointer;
    font-weight: 700;
  }

  .simple-details summary:focus-visible,
  .technical-details summary:focus-visible {
    outline: 2px solid var(--focus-ring);
    outline-offset: 3px;
    border-radius: 0.25rem;
  }

  .simple-details p {
    margin: 0.15rem 0 0;
    padding: 0.45rem 0.6rem;
    border-left: 2px solid var(--border-color);
    color: var(--text-secondary);
    line-height: 1.45;
  }

  .simple-details p.simple-direction-note {
    margin-top: 0.45rem;
    border-left-color: var(--status-warning-border);
    color: var(--text-secondary);
  }

  .technical-details {
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.72rem;
  }

  .technical-details summary {
    cursor: pointer;
    color: var(--text-secondary);
    font-weight: 700;
  }

  .technical-details dl {
    display: grid;
    gap: 0.4rem;
    margin: 0.7rem 0;
  }

  .technical-details dl > div {
    display: grid;
    grid-template-columns: minmax(6rem, 0.35fr) 1fr;
    gap: 0.6rem;
  }

  .technical-details dt {
    color: var(--text-secondary);
    font-weight: 700;
  }

  .technical-details dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .simple-card-disclosures {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 0.25rem 0.85rem;
    margin-top: 0.25rem;
    padding-top: 0.35rem;
    border-top: 1px solid var(--border-color);
  }

  .simple-card-disclosures > .simple-details,
  .simple-card-disclosures > .technical-details,
  .simple-card-disclosures > :global(.marker-sources-details) {
    flex: 0 1 auto;
  }

  .simple-card-disclosures > :global(.marker-sources-details) {
    margin: 0;
    border-top: 0;
    padding-top: 0;
  }

  .simple-card-disclosures > .simple-details[open],
  .simple-card-disclosures > .technical-details[open],
  .simple-card-disclosures > :global(.marker-sources-details[open]) {
    flex-basis: 100%;
  }

  .simple-card-disclosures summary {
    display: flex;
    min-width: 0;
    min-height: 2rem;
    align-items: center;
    overflow-wrap: anywhere;
    white-space: normal;
  }

  :global(.simple-card-disclosures > .marker-sources-details[open] summary) {
    margin-bottom: 0.6rem;
  }
</style>
