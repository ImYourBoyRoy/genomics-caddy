<!-- ./src/lib/components/report/VariantCard.svelte -->
<script lang="ts">
  import type { EvaluatedMarker, SeverityClass, EnrichedSource } from '../../types/genomics';
  import EvidenceBadge from './EvidenceBadge.svelte';
  import ConfidencePill from './ConfidencePill.svelte';
  import EffectDirectionBadge from './EffectDirectionBadge.svelte';
  import ContextSummary from './ContextSummary.svelte';
  import SourcesList from './SourcesList.svelte';
  import LinkedConditionsPanel from './LinkedConditionsPanel.svelte';
  import ConfirmWithList from './ConfirmWithList.svelte';
  import Tooltip from '../common/Tooltip.svelte';
  import '#lib/styles/components/report-detail.css';
  import { printBuild } from '../../utils/reportPrintBuild.svelte';
  import { cardEvidenceLevel, cardLabelModel } from '../../utils/markerCardCopy';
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
    /** Simple mode: whether this finding's row is open. The parent keeps one open at a time. */
    open?: boolean;
    onToggle?: () => void;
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
    open = false,
    onToggle,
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
  // One evidence level and at most one plain status in the header; the other labels move into Technical details.
  let evidenceLevel = $derived(cardEvidenceLevel(marker.evidence_tier));
  let labelModel = $derived(
    cardLabelModel({
      severityClass: String(marker.severity_class ?? ''),
      severityLabel: severity.plainLabel,
      directionLabel: showSimpleDirection ? simpleCopy.direction_label : '',
      relatedCount: relatedMarkerCount,
      hasDetails: isActiveFindings,
    }),
  );
  let headerStatus = $derived(labelModel.status);
  // Paper has nothing to press, so a printed report shows every finding in full.
  let showBody = $derived(isActiveFindings && (viewMode !== 'simple' || open || printBuild.requested));
  let bodyId = $derived(`finding-body-${marker.link_id}`);
  // Many findings share a plain title. The gene (unless the title names it) and marker ID tell the rows apart.
  let rowId = $derived(
    simpleFindingTitle.toLowerCase().includes(marker.gene.toLowerCase()) ? marker.rsid : `${marker.gene} ${marker.rsid}`,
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
  class:marker-card-open={viewMode === 'simple' && showBody}
  aria-label={cardAccessibleName()}
>
  <!-- Header row: a plain-language title in Simple mode; technical identity stays below. -->
  <div class="marker-top">
    {#if viewMode === 'simple'}
      <h5 class="gene-label simple-finding-title">
        {#if isActiveFindings}
          <button type="button" class="marker-row-toggle" aria-expanded={showBody} aria-controls={showBody ? bodyId : undefined} onclick={() => onToggle?.()}>
            <span class="marker-row-icon" aria-hidden="true">{showBody ? '▼' : '▶'}</span>
            <span><strong>{simpleFindingTitle}</strong><span class="marker-row-id">{rowId}</span></span>
          </button>
        {:else}
          <strong>{simpleFindingTitle}</strong>
        {/if}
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
              <button type="button" class="research-explore-link" aria-label="Open on genome map" onclick={() => onNavigateToVariant?.(marker.rsid, "map")}>Map</button>
              <button type="button" class="research-explore-link" aria-label="Open in raw browser" onclick={() => onNavigateToVariant?.(marker.rsid, "browser")}>Browser</button>
              <button
                type="button"
                class="research-explore-link"
                onclick={() => onExploreResearch?.(marker.rsid)}
                aria-label="Search enriched vector research"
              >
                Research
              </button>
            </span>
          {/if}
        </span>
        </h5>
      {/if}
    <div class="marker-meta">
      {#if viewMode === 'simple'}
        <!-- One line: the evidence level (press to explain) and at most one plain status. -->
        {#if evidenceLevel}
          <ConfidencePill confidence={evidenceLevel} />
        {:else}
          <EvidenceBadge tier={marker.evidence_tier} simple />
        {/if}
        {#if headerStatus}
          {#if headerStatus.kind === 'confirm' || headerStatus.kind === 'severity'}
            <span class="marker-severity-label simple-severity-label">
              <span class="severity-glyph" aria-hidden="true">{severity.glyph}</span>
              {headerStatus.text}
            </span>
          {:else if headerStatus.kind === 'direction'}
            {#if headerStatus.help}
              <Tooltip label={headerStatus.text} description={headerStatus.help}>
                <span class="simple-direction-label">{headerStatus.text}</span>
              </Tooltip>
            {:else}
              <span class="simple-direction-label">{headerStatus.text}</span>
            {/if}
          {:else}
            <Tooltip label={headerStatus.text} description={headerStatus.help}>
              <span class="related-finding-count">{headerStatus.text}</span>
            </Tooltip>
          {/if}
        {/if}
      {:else}
        <EvidenceBadge tier={marker.evidence_tier} />
        {#if (marker.context_tags && marker.context_tags.length > 0) || (marker.sex_scope && marker.sex_scope !== 'all')}
          <ContextSummary contextTags={marker.context_tags} scope={marker.sex_scope} maxVisible={1} />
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

  {#if showBody}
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

    <div class="marker-body" id={bodyId}>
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
                  ClinVar: {marker.clinvar_significance}
                  {#if marker.clinvar_review_status}
                    <span class="review-status">({marker.clinvar_review_status})</span>
                  {/if}
                </span>
              </Tooltip>
            {:else}
              <details class="clinvar-low-priority-detail">
                <summary class="enrichment-detail-summary">
                  <span>ClinVar (uncertain or benign)</span>
                </summary>
                <div class="enrichment-detail-body">
                  <Tooltip label="ClinVar classification" description={marker.clinvar_conditions || 'A local clinical-variant database annotation; review status and conditions are shown in Clinical details.'}>
                    <span class="clinvar-chip clinvar-{clinvarClass(marker.clinvar_significance)}">
                      ClinVar: {marker.clinvar_significance}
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
                Population: {marker.population_rarity}; frequency {formatAf(marker.population_af)}
              </span>
            </Tooltip>
          {/if}
          {#if marker.pharmgkb}
            <Tooltip label="PharmGKB medication context" description={marker.pharmgkb.phenotype || 'A medication-response annotation that requires the complete clinical PGx context.'}>
              <span class="pharmgkb-chip">
                PharmGKB: level {marker.pharmgkb.evidence_level} ({marker.pharmgkb.drug})
              </span>
            </Tooltip>
          {/if}
          {#if marker.clingen}
            <Tooltip label="ClinGen classification" description={marker.clingen.disease_label || 'A gene-validity annotation from the local ClinGen catalog.'}>
              <span class="clingen-chip">
                ClinGen: {marker.clingen.classification}
              </span>
            </Tooltip>
          {/if}
          {#if marker.mane}
            <Tooltip label="MANE transcript" description={`MANE status: ${marker.mane.mane_status}`}>
              <span class="mane-chip">
                MANE transcript: {marker.mane.refseq_transcript}
              </span>
            </Tooltip>
          {/if}
        </div>
      {/if}

      {#if viewMode !== 'simple'}
        <LinkedConditionsPanel
          associations={marker.gwas_associations}
          genotype={marker.normalized_genotype || marker.user_genotype}
          alleleSet={marker.expected_plus_alleles}
        />
      {/if}

      <!-- GWAS context (collapsed by default, expand on click) -->
      {#if viewMode !== 'simple' && marker.gwas_top_trait && marker.gwas_best_pvalue != null && marker.gwas_best_pvalue < 1e-5}
        <details class="gwas-detail">
          <summary>GWAS association</summary>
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
        <!-- Level 2: what your DNA says. -->
        <div class="mk-level mk-dna simple-finding-summary" role="group" aria-label="What your DNA says">
          <p class="mk-label">What your DNA says</p>
          <p class="simple-finding-text">
            <span class="simple-copy-field simple-copy-signal layperson-text">{simpleCopy.signal}</span>
            {#if simpleCopy.why_it_matters && simpleCopy.why_it_matters !== simpleCopy.signal}
              <span class="simple-copy-field layperson-text"> {simpleCopy.why_it_matters}</span>
            {/if}
          </p>
          {#if (marker.context_tags && marker.context_tags.length > 0) || (marker.sex_scope && marker.sex_scope !== 'all')}
            <ContextSummary contextTags={marker.context_tags} scope={marker.sex_scope} maxVisible={1} />
          {/if}
          {#if marker.population_rarity && marker.population_af != null}
            <div class="enrichment-row simple-population-row">
              <Tooltip label="gnomAD population frequency" description="How often this allele appears in the gnomAD reference population. This is not the chance it will cause a condition or your personal risk.">
                <span class="population-chip">
                  Population: {marker.population_rarity}; frequency {formatAf(marker.population_af)}
                </span>
              </Tooltip>
            </div>
          {/if}
          <LinkedConditionsPanel
            associations={marker.gwas_associations}
            genotype={marker.normalized_genotype || marker.user_genotype}
            alleleSet={marker.expected_plus_alleles}
            compact
          />
          {#if callabilityState !== 'callable'}
            <div class="simple-callability-note" role="note">
              <strong>Evaluation status</strong>
              <span>{callabilityExplanation(callabilityState)}</span>
            </div>
          {/if}
        </div>

        <!-- Level 3: what to do. -->
        <div class="mk-level mk-action" role="group" aria-label="What to do">
          <p class="mk-label">What to do</p>
          <p class="simple-next-step">{getCompactSimpleReviewAction(simpleCopy.review_action)}</p>
          {#if hasCallableGenotype}
            <ConfirmWithList confirmWith={marker.confirm_with} />
          {/if}
          {#if benefitsFromContext && onOpenContext}
            <button type="button" class="btn btn-secondary btn-sm simple-add-context" onclick={() => onOpenContext?.()}>
              Add diet, medications, or habits to refine this
            </button>
          {/if}
        </div>

        <!-- Everything technical sits behind one disclosure. -->
        <details class="mk-technical">
          <summary>Technical details</summary>
          <div class="mk-technical-body">
            <section class="mk-tech-block simple-details">
              <h6 class="mk-tech-heading">Marker-specific interpretation</h6>
              {#if marker.interpretation_allowed && hasCallableGenotype && marker.interpretation?.trim()}
                <p>{marker.interpretation}</p>
                <p class="simple-direction-note">
                  This wording comes from the marker's curated interpretation. If it does not explicitly state a higher/lower or increased/reduced effect, direction is not established here. DNA does not measure current hormone, nutrient, immune, or pathway levels.
                </p>
              {:else}
                <p>A marker-specific effect was not evaluated for this DNA call, so this report cannot assign a higher or lower direction.</p>
              {/if}
            </section>
            <section class="mk-tech-block technical-details">
              <h6 class="mk-tech-heading">Technical data</h6>
              <dl>
                <div><dt>Gene / marker</dt><dd>{marker.gene} · {marker.rsid}</dd></div>
                <div><dt>DNA call</dt><dd>{marker.user_genotype}</dd></div>
                <div><dt>Callability</dt><dd>{callabilityStateLabel(callabilityState)}</dd></div>
                <div><dt>Orientation</dt><dd>{orientationStateLabel(orientationState)}</dd></div>
                <div><dt>Evidence tier</dt><dd>{marker.evidence_tier}</dd></div>
                {#each labelModel.details as fact (fact.term)}
                  <div><dt>{fact.term}</dt><dd>{fact.text}</dd></div>
                {/each}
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
            </section>
            {#if hasCallableGenotype}
              <section class="mk-tech-block">
                <h6 class="mk-tech-heading">Sources</h6>
                <SourcesList sources={marker.sources} dbSources={marker.db_enriched_sources} embedded />
              </section>
            {/if}
          </div>
        </details>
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
