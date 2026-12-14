// ./src-tauri/src/report/sequencing.rs
/*
Module Docstring:
Purpose: Indel-aware ClinVar scan for profiles imported from a sequencing VCF (exome or genome).
Responsibilities:
- Match every carried variant (SNV or indel, in the file's own assembly) against ClinVar's `PositionVCF`,
  `ReferenceAlleleVCF` and `AlternateAlleleVCF` by exact chromosome, position, reference and alternate.
- Apply the same condition-level filters as the array scan (non-benign, criteria-reviewed, germline, ClinGen
  inheritance and relevance) and produce the same `GenomeWideClinVarAssociation` records.
Key Inputs: `sequence_variants` for the sample plus the attached `clinvar` and `clinvar_submissions` catalogs.
Key Outputs: `GenomeWideClinVarDiscovery` with counts and condition links only (never alleles of the person).
Operational Notes:
- ClinVar is read once into a small coordinate map (qualifying pathogenic-class variants only), then the sample's
  variants are streamed past it, so a whole-genome file costs one pass rather than one query per variant.
- ClinVar variants without a dbSNP rsID are present only in an index built by a version that keeps them; the report
  says so when they are missing, because about one in four pathogenic variants has no rsID.
- A matched record is labelled `sequenced_call`: consumer-array artifact rules do not apply and frequency is not
  checked, except for SNVs with an rsID, which still go through the population-frequency guard.
*/

use super::*;

/// True when the profile was imported from a VCF rather than an array export.
pub(super) fn is_sequencing_profile(provenance: Option<&crate::parser::ImportProvenance>) -> bool {
    provenance.is_some_and(|item| crate::source_capability::is_vcf_format(&item.diagnostics.format))
}

type LocusKey = (String, i64, String, String);

fn is_haploid_sex_chromosome(chromosome: &str) -> bool {
    matches!(chromosome, "X" | "Y")
}

/// ClinVar variants worth matching a sequencing file against: pathogenic-class aggregate classification with usable
/// VCF alleles on the sample's assembly, keyed by the minimal anchored (chromosome, position, ref, alt).
fn load_clinvar_loci(conn: &Connection, assembly: &str) -> Result<HashMap<LocusKey, Vec<String>>, String> {
    let mut statement = conn
        .prepare(
            "SELECT chromosome, position_vcf, reference_allele_vcf, alternate_allele_vcf, variation_id
             FROM clinvar.clinvar_reference
             WHERE assembly = ?1
               AND position_vcf IS NOT NULL
               AND reference_allele_vcf <> '' AND alternate_allele_vcf <> ''
               AND clinical_significance LIKE '%athogenic%'",
        )
        .map_err(|error| format!("Prepare ClinVar locus index: {error}"))?;
    let rows = statement
        .query_map([assembly], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, i64>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
            ))
        })
        .map_err(|error| format!("Read ClinVar locus index: {error}"))?;
    let mut loci: HashMap<LocusKey, Vec<String>> = HashMap::new();
    for row in rows {
        let (chromosome, position, reference, alternate, variation_id) = row.map_err(|error| error.to_string())?;
        let (position, reference, alternate) = crate::vcf::normalize_variant(
            u64::try_from(position).unwrap_or(0),
            &reference.to_ascii_uppercase(),
            &alternate.to_ascii_uppercase(),
        );
        let ids = loci
            .entry((chromosome.trim().to_ascii_uppercase(), i64::try_from(position).unwrap_or(0), reference, alternate))
            .or_default();
        if !ids.contains(&variation_id) {
            ids.push(variation_id);
        }
    }
    Ok(loci)
}

struct Hit {
    variation_id: String,
    chromosome: String,
    position: i64,
    reference: String,
    alternate: String,
    copies: u8,
    ploidy: u8,
    /// Set for a deletion or duplication matched by region overlap; carries the overlap that justified it.
    structural: Option<StructuralOverlap>,
}

#[derive(Debug, Clone, Copy)]
struct StructuralOverlap {
    kind: crate::vcf::StructuralKind,
    /// Reciprocal overlap in whole percent: the smaller of the two overlap fractions (file and ClinVar).
    percent: u32,
}

/// A file deletion or duplication counts as ClinVar's when each covers at least this share of the other. Callers place
/// breakpoints a little differently from curated records, so exact coordinates are not required; a lower bar would
/// match a small ClinVar deletion inside a large event.
const MIN_RECIPROCAL_OVERLAP: f64 = 0.7;

/// Streams the sample's sequencing variants past the ClinVar locus map and returns every exact match. `tick` is called
/// once per variant with (variants read, matches so far) so callers can throttle their own progress reporting.
fn collect_hits<F: FnMut(u64, usize)>(
    conn: &Connection,
    sample_id: i64,
    loci: &HashMap<LocusKey, Vec<String>>,
    mut tick: F,
) -> Result<Vec<Hit>, String> {
    let mut statement = conn
        .prepare(
            "SELECT chromosome, position, ref_allele, alt_allele, copies, ploidy
             FROM sequence_variants WHERE sample_id = ?1",
        )
        .map_err(|error| format!("Prepare sequencing variant scan: {error}"))?;
    let mut rows = statement
        .query([sample_id])
        .map_err(|error| format!("Run sequencing variant scan: {error}"))?;
    let mut hits: Vec<Hit> = Vec::new();
    let mut completed = 0u64;
    while let Some(row) = rows.next().map_err(|error| error.to_string())? {
        completed += 1;
        let chromosome: String = row.get(0).unwrap_or_default();
        let position: i64 = row.get(1).unwrap_or(0);
        let reference: String = row.get(2).unwrap_or_default();
        let alternate: String = row.get(3).unwrap_or_default();
        let key = (chromosome, position, reference, alternate);
        if let Some(ids) = loci.get(&key) {
            let copies = u8::try_from(row.get::<_, i64>(4).unwrap_or(1)).unwrap_or(1);
            let ploidy = u8::try_from(row.get::<_, i64>(5).unwrap_or(2)).unwrap_or(2);
            let (chromosome, position, reference, alternate) = key;
            for variation_id in ids {
                hits.push(Hit {
                    variation_id: variation_id.clone(),
                    chromosome: chromosome.clone(),
                    position,
                    reference: reference.clone(),
                    alternate: alternate.clone(),
                    copies,
                    ploidy,
                    structural: None,
                });
            }
        }
        tick(completed, hits.len());
    }
    Ok(hits)
}

/// Matches the sample's structural variants (deletions and duplications) against ClinVar's pathogenic-class
/// deletions and duplications of the same direction by reciprocal overlap.
fn collect_structural_hits(conn: &Connection, sample_id: i64, assembly: &str) -> Result<Vec<Hit>, String> {
    let mut variants = conn
        .prepare(
            "SELECT chromosome, start_position, end_position, kind, copies, ploidy
             FROM structural_variants WHERE sample_id = ?1",
        )
        .map_err(|error| format!("Prepare structural variant scan: {error}"))?;
    let mut clinvar = conn
        .prepare(
            "SELECT variation_id, start, stop FROM clinvar.clinvar_structural
             WHERE assembly = ?1 AND chromosome = ?2 AND sv_class = ?3 AND start <= ?5 AND stop >= ?4",
        )
        .map_err(|error| format!("Prepare ClinVar structural lookup: {error}"))?;
    let mut rows = variants
        .query([sample_id])
        .map_err(|error| format!("Run structural variant scan: {error}"))?;
    let mut hits = Vec::new();
    while let Some(row) = rows.next().map_err(|error| error.to_string())? {
        let chromosome = row.get::<_, String>(0).unwrap_or_default().trim().to_ascii_uppercase();
        let start: i64 = row.get(1).unwrap_or(0);
        let end: i64 = row.get(2).unwrap_or(0);
        let kind = match row.get::<_, String>(3).unwrap_or_default().as_str() {
            "loss" => crate::vcf::StructuralKind::Loss,
            "gain" => crate::vcf::StructuralKind::Gain,
            _ => continue,
        };
        let copies = u8::try_from(row.get::<_, i64>(4).unwrap_or(1)).unwrap_or(1);
        let ploidy = u8::try_from(row.get::<_, i64>(5).unwrap_or(2)).unwrap_or(2);
        if end < start {
            continue;
        }
        let file_length = (end - start + 1) as f64;
        let mut candidates = clinvar
            .query(rusqlite::params![assembly, chromosome, kind.as_str(), start, end])
            .map_err(|error| format!("Run ClinVar structural lookup: {error}"))?;
        while let Some(candidate) = candidates.next().map_err(|error| error.to_string())? {
            let variation_id: String = candidate.get(0).unwrap_or_default();
            let clinvar_start: i64 = candidate.get(1).unwrap_or(0);
            let clinvar_stop: i64 = candidate.get(2).unwrap_or(0);
            let overlap = (end.min(clinvar_stop) - start.max(clinvar_start) + 1).max(0) as f64;
            let clinvar_length = (clinvar_stop - clinvar_start + 1).max(1) as f64;
            let reciprocal = (overlap / file_length).min(overlap / clinvar_length);
            if reciprocal >= MIN_RECIPROCAL_OVERLAP {
                hits.push(Hit {
                    variation_id,
                    chromosome: chromosome.clone(),
                    position: start,
                    reference: String::new(),
                    alternate: String::new(),
                    copies,
                    ploidy,
                    structural: Some(StructuralOverlap { kind, percent: (reciprocal * 100.0).floor() as u32 }),
                });
            }
        }
    }
    Ok(hits)
}

/// One exact ClinVar match in a sequencing file, with the coordinates gnomAD is queried by.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub(crate) struct SequencingHitLocus {
    pub chromosome: String,
    pub position: i64,
    pub reference: String,
    pub alternate: String,
}

/// Distinct exact ClinVar matches for a sequencing profile, so population frequency can be looked up (asynchronously,
/// and cached) before the report runs. Empty unless the profile is a GRCh38 sequencing file with a usable ClinVar
/// index, because gnomAD is a GRCh38 resource.
pub(crate) fn sequencing_hit_loci(
    conn: &Connection,
    sample_id: i64,
    provenance: Option<&crate::parser::ImportProvenance>,
) -> Result<Vec<SequencingHitLocus>, String> {
    if !is_sequencing_profile(provenance)
        || !catalog_table_available(conn, "clinvar", "clinvar_reference")
        || provenance.and_then(|item| assembly_for_source_build(&item.diagnostics.source_build)) != Some("GRCh38")
    {
        return Ok(Vec::new());
    }
    let loci = load_clinvar_loci(conn, "GRCh38")?;
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for hit in collect_hits(conn, sample_id, &loci, |_, _| {})? {
        let locus = SequencingHitLocus {
            chromosome: hit.chromosome,
            position: hit.position,
            reference: hit.reference,
            alternate: hit.alternate,
        };
        if seen.insert(locus.clone()) {
            out.push(locus);
        }
    }
    Ok(out)
}

pub(super) fn fetch_sequencing_clinvar_discovery<F>(
    conn: &Connection,
    sample_id: i64,
    provenance: Option<&crate::parser::ImportProvenance>,
    guard: &FrequencyGuard,
    on_progress: &mut F,
    report_started: Instant,
    warnings: &mut Vec<String>,
) -> Result<GenomeWideClinVarDiscovery, String>
where
    F: FnMut(ReportProgress),
{
    let variants_scanned: u64 = conn
        .query_row("SELECT COUNT(*) FROM sequence_variants WHERE sample_id = ?1", [sample_id], |row| {
            row.get::<_, i64>(0)
        })
        .unwrap_or(0)
        .max(0) as u64;
    let mut discovery = GenomeWideClinVarDiscovery {
        genotypes_scanned: variants_scanned,
        allele_orientation: "Sequencing reference alleles (exact position and allele match)".to_string(),
        ..GenomeWideClinVarDiscovery::default()
    };
    if !catalog_table_available(conn, "clinvar", "clinvar_reference")
        || !catalog_table_available(conn, "clinvar_submissions", "clinvar_submissions")
    {
        return Ok(discovery);
    }
    discovery.local_index_ready = true;
    discovery.source_asset_ids =
        vec!["clinvar_variant_summary".to_string(), "clinvar_submission_summary".to_string()];

    let source_build = provenance
        .map(|item| item.diagnostics.source_build.clone())
        .unwrap_or_default();
    let Some(assembly) = assembly_for_source_build(&source_build) else {
        discovery.allele_orientation = "Unverified assembly; exact ClinVar matching unavailable".to_string();
        return Ok(discovery);
    };

    let has_unindexed: bool = conn
        .query_row("SELECT EXISTS(SELECT 1 FROM clinvar.clinvar_reference WHERE rsid = '')", [], |row| row.get(0))
        .unwrap_or(false);
    if !has_unindexed {
        warnings.push(
            "The installed ClinVar index predates support for variants without rsIDs, which are about one in four pathogenic variants. Refresh ClinVar in Settings to include them; until then a sequencing file is only checked against variants that have an rsID."
                .to_string(),
        );
    }

    let scan_started = Instant::now();
    notify_report_progress(
        on_progress,
        ReportProgressUpdate {
            sample_id,
            phase: "clinvar",
            status: "Preparing ClinVar for sequencing variants",
            current: 0,
            total: variants_scanned,
            matches: 0,
            matches_label: "exact variant matches found",
            report_started,
            phase_started: scan_started,
        },
    );
    let loci = load_clinvar_loci(conn, assembly)?;

    let mut last_progress_at = scan_started;
    let mut hits = collect_hits(conn, sample_id, &loci, |completed, matches| {
        let now = Instant::now();
        if now.duration_since(last_progress_at).as_millis() >= 400 {
            notify_report_progress(
                on_progress,
                ReportProgressUpdate {
                    sample_id,
                    phase: "clinvar",
                    status: "Checking sequencing variants against local ClinVar records",
                    current: completed,
                    total: variants_scanned,
                    matches: matches as u64,
                    matches_label: "exact variant matches found",
                    report_started,
                    phase_started: scan_started,
                },
            );
            last_progress_at = now;
        }
    })?;

    // Deletions and duplications of 50 or more bases come from a separate ClinVar table that only an index built by a
    // recent version has; say so when the file has some and the table is missing.
    let structural_in_file: i64 = conn
        .query_row("SELECT COUNT(*) FROM structural_variants WHERE sample_id = ?1", [sample_id], |row| row.get(0))
        .unwrap_or(0);
    let structural_table = catalog_table_available(conn, "clinvar", "clinvar_structural");
    if structural_table {
        hits.extend(collect_structural_hits(conn, sample_id, assembly)?);
    } else if structural_in_file > 0 {
        warnings.push(format!(
            "Your file lists {structural_in_file} deletions or duplications, but the installed ClinVar index predates structural matching. Refresh ClinVar in Settings to compare them with ClinVar's pathogenic deletions and duplications."
        ));
    }

    // `+c.assembly` keeps SQLite from choosing the (assembly, chromosome, start) index for this lookup. Without it
    // each hit walked the whole assembly (about 3 s per hit on a 500k-row index, more on a full ClinVar), which made a
    // genome with 75 hits take minutes; with it the variation_id index answers in microseconds.
    let mut submissions = conn
        .prepare(
            "SELECT c.gene_symbol, c.clinical_significance, c.rsid,
                    s.scv, s.clinical_significance, s.reported_phenotype_info,
                    s.submitted_phenotype_info, s.review_status, s.date_last_evaluated,
                    s.origin_counts, s.somatic_clinical_impact, s.oncogenicity
             FROM clinvar.clinvar_reference AS c
             JOIN clinvar_submissions.clinvar_submissions AS s ON s.variation_id = c.variation_id
             WHERE c.variation_id = ?1 AND +c.assembly = ?2",
        )
        .map_err(|error| format!("Prepare ClinVar submission lookup: {error}"))?;
    // The same record for a structural match, read from the structural table (it has no rsID or VCF alleles).
    let mut structural_submissions = if structural_table {
        Some(conn
        .prepare(
            "SELECT c.gene_symbol, c.clinical_significance, '',
                    s.scv, s.clinical_significance, s.reported_phenotype_info,
                    s.submitted_phenotype_info, s.review_status, s.date_last_evaluated,
                    s.origin_counts, s.somatic_clinical_impact, s.oncogenicity
             FROM clinvar.clinvar_structural AS c
             JOIN clinvar_submissions.clinvar_submissions AS s ON s.variation_id = c.variation_id
             WHERE c.variation_id = ?1 AND c.assembly = ?2",
        )
        .map_err(|error| format!("Prepare ClinVar structural submission lookup: {error}"))?)
    } else {
        None
    };

    // gnomAD is a GRCh38 resource, and its answers are cached locally by a lookup that runs before the report (see
    // `sequencing_hit_loci`). The scan itself never touches the network.
    let gnomad_cache_ready =
        assembly == "GRCh38" && catalog_table_available(conn, "reference", "gnomad_variant_cache");
    let mut frequency_checked: HashSet<String> = HashSet::new();
    let mut seen = HashSet::new();
    let mut matched_variants = HashSet::new();
    let mut structural_matched: HashSet<String> = HashSet::new();
    let mut hemizygous_keys: HashSet<String> = HashSet::new();
    let mut matches = Vec::new();
    for hit in &hits {
        let gnomad_frequency = if gnomad_cache_ready && hit.structural.is_none() {
            crate::research::gnomad::cached_frequency_for_variant(
                conn,
                &hit.chromosome,
                hit.position,
                &hit.reference,
                &hit.alternate,
            )
        } else {
            None
        };
        let statement = match (hit.structural.is_some(), structural_submissions.as_mut()) {
            (true, Some(structural)) => structural,
            _ => &mut submissions,
        };
        let mut rows = statement
            .query(rusqlite::params![hit.variation_id, assembly])
            .map_err(|error| format!("Run ClinVar submission lookup: {error}"))?;
        while let Some(row) = rows.next().map_err(|error| error.to_string())? {
            let gene: String = row.get(0).unwrap_or_default();
            let aggregate: String = row.get(1).unwrap_or_default();
            let rsid: String = row.get(2).unwrap_or_default();
            let scv: String = row.get(3).unwrap_or_default();
            let clinical_significance: String = row.get(4).unwrap_or_default();
            let reported_phenotype: String = row.get(5).unwrap_or_default();
            let submitted_phenotype: String = row.get(6).unwrap_or_default();
            let review_status: String = row.get(7).unwrap_or_default();
            let last_evaluated: String = row.get(8).unwrap_or_default();
            let origin_counts: String = row.get(9).unwrap_or_default();
            let somatic_clinical_impact: String = row.get(10).unwrap_or_default();
            let oncogenicity: String = row.get(11).unwrap_or_default();
            if scv.is_empty() {
                continue;
            }
            let Some(association_is) = clinvar_submission_kind(&clinical_significance) else {
                continue;
            };
            if variant_summary_is_benign_consensus(&aggregate)
                || !review_status_has_criteria(&review_status)
                || origin_counts.to_ascii_lowercase().contains("somatic")
                || clinvar_field_is_present(&somatic_clinical_impact)
                || clinvar_field_is_present(&oncogenicity)
            {
                continue;
            }
            let condition = if clinvar_field_is_present(&submitted_phenotype) {
                submitted_phenotype
            } else {
                reported_phenotype
            };
            if !clinvar_field_is_present(&condition) {
                continue;
            }

            let haploid = hit.ploidy == 1;
            let effective_copies = if haploid { 2 } else { hit.copies };
            let single_base = hit.reference.len() == 1 && hit.alternate.len() == 1;
            let (copies, plausibility, allele_frequency) = if single_base && !rsid.is_empty() {
                let reference = hit.reference.chars().next().unwrap_or('N');
                let alternate = hit.alternate.chars().next().unwrap_or('N');
                let calls = if effective_copies >= 2 { [alternate, alternate] } else { [reference, alternate] };
                match guard.assess(&rsid, reference, alternate, calls, || true) {
                    Ok(assessment) => (assessment.copies, assessment.plausibility, assessment.allele_frequency),
                    Err(_) => continue,
                }
            } else {
                (effective_copies, Plausibility::SequencedCall, None)
            };
            // A cached gnomAD frequency covers what the bundled ClinVar-VCF table cannot: indels, variants without an
            // rsID, and SNVs outside its roughly 19,000 rsIDs. The higher of the two frequencies decides, because the
            // question is whether the variant is too common to cause a rare disease.
            let (plausibility, allele_frequency) = match gnomad_frequency {
                Some(frequency) => {
                    frequency_checked.insert(hit.variation_id.clone());
                    let combined = allele_frequency.map_or(frequency, |known| known.max(frequency));
                    let plausibility = if combined >= crate::frequency_guard::COMMON_VARIANT_FREQUENCY {
                        Plausibility::TooCommonForDisease
                    } else if matches!(plausibility, Plausibility::SingleCopyUnchecked | Plausibility::FrequencyUnchecked) {
                        // The bundled table had no frequency for this rsID; gnomAD now does, and it is not common.
                        Plausibility::Plausible
                    } else {
                        plausibility
                    };
                    (plausibility, Some(combined))
                }
                None => (plausibility, allele_frequency),
            };

            let unique_key = format!("{}|{scv}|{condition}", hit.variation_id);
            if !seen.insert(unique_key) {
                continue;
            }
            let label = if rsid.is_empty() { format!("clinvar:{}", hit.variation_id) } else { rsid.clone() };
            matched_variants.insert(hit.variation_id.clone());
            if hit.structural.is_some() {
                structural_matched.insert(hit.variation_id.clone());
            }
            if haploid && is_haploid_sex_chromosome(&hit.chromosome) {
                hemizygous_keys.insert(format!("{}|{scv}", hit.variation_id));
            }
            discovery.association_count += 1;
            matches.push(GenomeWideClinVarAssociation {
                association_is: association_is.to_string(),
                association_scope: "variant".to_string(),
                condition: condition.trim().to_string(),
                rsid: label,
                gene_symbol: (!gene.trim().is_empty()).then_some(gene),
                variation_id: hit.variation_id.clone(),
                scv_accession: scv.clone(),
                clinical_significance,
                variant_summary_clinical_significance: aggregate.clone(),
                review_status,
                last_evaluated: (!last_evaluated.trim().is_empty()).then_some(last_evaluated),
                allele_match: "matched".to_string(),
                origin_status: match hit.structural {
                    Some(overlap) => format!(
                        "Structural match: your file's {} overlaps this ClinVar {} by at least {}% in both directions. Confirm the exact breakpoints with a clinical test.",
                        if overlap.kind == crate::vcf::StructuralKind::Loss { "deletion" } else { "duplication" },
                        if overlap.kind == crate::vcf::StructuralKind::Loss { "deletion" } else { "duplication" },
                        overlap.percent
                    ),
                    None if origin_counts.to_ascii_lowercase().contains("germline") => {
                        "Germline observation reported".to_string()
                    }
                    None => "Origin not specified".to_string(),
                },
                variant_summary_conflict: aggregate.to_ascii_lowercase().contains("conflict"),
                source_url: format!("https://www.ncbi.nlm.nih.gov/clinvar/?term={scv}"),
                alt_allele_copies: copies,
                plausibility: plausibility.as_str().to_string(),
                allele_frequency,
                inheritance: Vec::new(),
                relevance: RELEVANCE_UNCLEAR.to_string(),
            });
        }
    }

    apply_gene_inheritance_and_relevance(conn, &mut matches, |item| {
        hemizygous_keys.contains(&format!("{}|{}", item.variation_id, item.scv_accession))
    });
    sort_genomewide_matches(&mut matches);
    discovery.exact_variant_count = matched_variants.len() as u64;
    let small_matched = matched_variants.iter().filter(|id| !structural_matched.contains(*id)).count();
    if gnomad_cache_ready && small_matched > 0 {
        let checked = matched_variants.iter().filter(|id| frequency_checked.contains(*id)).count();
        if checked < small_matched {
            warnings.push(format!(
                "Population frequency (gnomAD) was available for {checked} of {small_matched} matched variants. Variants without it were not screened out as too common to cause a rare disease. Turn on gnomAD lookups in Settings and regenerate the report to fill the gap."
            ));
        }
    }
    discovery.omitted_association_count =
        matches.len().saturating_sub(MAX_GENOMEWIDE_CLINVAR_ASSOCIATIONS) as u64;
    matches.truncate(MAX_GENOMEWIDE_CLINVAR_ASSOCIATIONS);
    discovery.associations = matches;
    notify_report_progress(
        on_progress,
        ReportProgressUpdate {
            sample_id,
            phase: "clinvar",
            status: "Finished checking sequencing variants against local ClinVar records",
            current: variants_scanned,
            total: variants_scanned,
            matches: discovery.exact_variant_count,
            matches_label: "exact variant matches found",
            report_started,
            phase_started: scan_started,
        },
    );
    Ok(discovery)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::parser::{ImportProvenance, ParseDiagnostics};
    use std::io::Cursor;

    /// Synthetic ClinVar and ClinGen rows. The "SYNGAP1" variants below are invented positions for testing the
    /// matching logic; they are not real ClinVar records.
    fn fixture() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute("ATTACH DATABASE ':memory:' AS clinvar", []).unwrap();
        conn.execute("ATTACH DATABASE ':memory:' AS clinvar_submissions", []).unwrap();
        conn.execute_batch(
            "CREATE TABLE clinvar.clinvar_reference (
                rsid TEXT, variation_id TEXT, gene_symbol TEXT, chromosome TEXT, position_vcf INTEGER,
                reference_allele_vcf TEXT, alternate_allele_vcf TEXT, clinical_significance TEXT,
                review_status TEXT, origin_simple TEXT, assembly TEXT
            );
            CREATE TABLE clinvar_submissions.clinvar_submissions (
                scv TEXT, variation_id TEXT, clinical_significance TEXT,
                reported_phenotype_info TEXT, submitted_phenotype_info TEXT,
                review_status TEXT, date_last_evaluated TEXT, origin_counts TEXT,
                somatic_clinical_impact TEXT, oncogenicity TEXT
            );
            CREATE TABLE clingen_gene_validity (
                gene_symbol TEXT, disease_label TEXT, classification TEXT, hgnc_id TEXT, moi TEXT, report_url TEXT
            );
            CREATE TABLE sequence_variants (
                sample_id INTEGER NOT NULL, chromosome TEXT NOT NULL, position INTEGER NOT NULL,
                ref_allele TEXT NOT NULL, alt_allele TEXT NOT NULL, copies INTEGER NOT NULL,
                ploidy INTEGER NOT NULL DEFAULT 2, rsid TEXT NOT NULL DEFAULT ''
            );
            CREATE TABLE genotypes (
                sample_id INTEGER NOT NULL, rsid TEXT NOT NULL, chromosome TEXT NOT NULL,
                position_grch37 INTEGER, position_grch38 INTEGER, allele1 TEXT NOT NULL, allele2 TEXT NOT NULL
            );
            INSERT INTO clinvar.clinvar_reference VALUES
              ('', '5001', 'SYNGAP1', '6', 1000, 'AGT', 'A', 'Pathogenic', 'criteria provided, single submitter', 'germline', 'GRCh38'),
              ('rs999', '5002', 'SYNGAP1', '6', 2000, 'C', 'T', 'Pathogenic', 'criteria provided, single submitter', 'germline', 'GRCh38'),
              ('', '5003', 'OTHER1', '7', 3000, 'G', 'GA', 'Benign', 'criteria provided, single submitter', 'germline', 'GRCh38'),
              ('', '5001', 'SYNGAP1', '6', 9999, 'AGT', 'A', 'Pathogenic', 'criteria provided, single submitter', 'germline', 'GRCh37');
            INSERT INTO clinvar_submissions.clinvar_submissions VALUES
              ('SCV000000101.1', '5001', 'Pathogenic', 'MedGen:C1 (x)', 'Synthetic neurodevelopmental disorder', 'criteria provided, single submitter', '2026-01-01', 'germline:1', 'NA', '-'),
              ('SCV000000102.1', '5002', 'Pathogenic', 'MedGen:C1 (x)', 'Synthetic neurodevelopmental disorder', 'criteria provided, single submitter', '2026-01-01', 'germline:1', 'NA', '-'),
              ('SCV000000103.1', '5003', 'Benign', 'MedGen:C2 (y)', 'Synthetic benign trait', 'criteria provided, single submitter', '2026-01-01', 'germline:1', 'NA', '-');
            INSERT INTO clingen_gene_validity VALUES
              ('SYNGAP1', 'complex neurodevelopmental disorder', 'Definitive', 'HGNC:11497', 'AD', '');",
        )
        .unwrap();
        conn
    }

    fn provenance(build: &str, format: &str) -> ImportProvenance {
        ImportProvenance::new(
            "synthetic-import".into(),
            "synthetic.vcf".into(),
            "synthetic-sha".into(),
            ParseDiagnostics {
                format: format.into(),
                vendor: "synthetic".into(),
                delimiter: "TSV".into(),
                source_build: build.into(),
                coordinate_system: "1-based-inclusive".into(),
                allele_orientation: "forward-strand (VCF reference)".into(),
                total_rows: 3,
                accepted_rows: 3,
                malformed_rows: 0,
                duplicate_rows: 0,
                warnings: Vec::new(),
            },
        )
    }

    fn import_vcf(conn: &Connection, body: &str) {
        let text = format!(
            "##fileformat=VCFv4.2\n##reference=GRCh38.fa\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO\tFORMAT\tS1\n{body}"
        );
        let parsed = crate::vcf::parse_vcf_reader(Cursor::new(text)).unwrap();
        for variant in &parsed.variants {
            conn.execute(
                "INSERT INTO sequence_variants (sample_id, chromosome, position, ref_allele, alt_allele, copies, ploidy, rsid)
                 VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                rusqlite::params![
                    variant.chromosome,
                    variant.position as i64,
                    variant.reference,
                    variant.alternate,
                    i64::from(variant.copies),
                    i64::from(variant.ploidy),
                    variant.rsid
                ],
            )
            .unwrap();
        }
    }

    fn scan(conn: &Connection, provenance: &ImportProvenance) -> (GenomeWideClinVarDiscovery, Vec<String>) {
        let mut warnings = Vec::new();
        let discovery = fetch_sequencing_clinvar_discovery(
            conn,
            1,
            Some(provenance),
            FrequencyGuard::bundled(),
            &mut |_| {},
            Instant::now(),
            &mut warnings,
        )
        .unwrap();
        (discovery, warnings)
    }

    #[test]
    fn a_synthetic_frameshift_without_an_rsid_is_matched_and_scored_from_a_vcf() {
        let conn = fixture();
        import_vcf(
            &conn,
            concat!(
                "6\t1000\t.\tAGT\tA\t50\tPASS\t.\tGT:DP:GQ\t0/1:40:99\n",
                "6\t2000\trs999\tC\tT\t50\tPASS\t.\tGT:DP:GQ\t0/1:40:99\n",
                "6\t1001\t.\tG\tT\t50\tPASS\t.\tGT\t0/1\n",
                "7\t3000\t.\tG\tGA\t50\tPASS\t.\tGT\t0/1\n",
            ),
        );
        let provenance = provenance("GRCh38", "VCF");
        assert!(sequencing::is_sequencing_profile(Some(&provenance)));
        let (discovery, warnings) = scan(&conn, &provenance);

        assert!(discovery.local_index_ready);
        assert_eq!(discovery.genotypes_scanned, 4);
        assert_eq!(discovery.exact_variant_count, 2);
        assert_eq!(discovery.association_count, 2);
        assert!(warnings.is_empty(), "an index that keeps rsID-less variants needs no refresh warning");
        let frameshift = discovery.associations.iter().find(|item| item.variation_id == "5001").unwrap();
        assert_eq!(frameshift.rsid, "clinvar:5001");
        assert_eq!(frameshift.gene_symbol.as_deref(), Some("SYNGAP1"));
        assert_eq!(frameshift.condition, "Synthetic neurodevelopmental disorder");
        assert_eq!(frameshift.plausibility, "sequenced_call");
        assert_eq!(frameshift.alt_allele_copies, 1);
        // Dominant gene, one copy: may be relevant, never merely a carrier.
        assert_eq!(frameshift.relevance, "may_be_relevant");
        let snv = discovery.associations.iter().find(|item| item.variation_id == "5002").unwrap();
        assert_eq!(snv.rsid, "rs999");
        // The benign aggregate classification never becomes a candidate.
        assert!(discovery.associations.iter().all(|item| item.variation_id != "5003"));
        // Counts and condition links only: the person's alleles are never serialized.
        let serialized = serde_json::to_string(&discovery).unwrap();
        assert!(!serialized.contains("AGT") && !serialized.contains("allele1"));
    }


    fn add_gnomad_cache(conn: &Connection) {
        conn.execute("ATTACH DATABASE ':memory:' AS reference", []).unwrap();
        crate::research::gnomad::migrate_gnomad_schema(conn).unwrap();
    }

    fn cache_frequency(conn: &Connection, chrom: &str, pos: i64, reference: &str, alt: &str, af: f64, status: &str) {
        conn.execute(
            "INSERT INTO reference.gnomad_variant_cache
               (cache_id, release, source_mode, dataset, chrom, pos, ref, alt, af, popmax, fetched_at, parser_version, lookup_status)
             VALUES (?1, 'v4.1.0', 'remote_indexed_vcf_https', 'genomes', ?2, ?3, ?4, ?5, ?6, ?6, 1, 'test', ?7)",
            rusqlite::params![format!("{chrom}|{pos}|{reference}|{alt}"), chrom, pos, reference, alt, af, status],
        )
        .unwrap();
    }

    #[test]
    fn a_cached_gnomad_frequency_screens_out_a_variant_too_common_to_cause_a_rare_disease() {
        let conn = fixture();
        add_gnomad_cache(&conn);
        import_vcf(
            &conn,
            concat!(
                "6\t1000\t.\tAGT\tA\t50\tPASS\t.\tGT:DP:GQ\t0/1:40:99\n",
                "6\t2000\trs999\tC\tT\t50\tPASS\t.\tGT:DP:GQ\t0/1:40:99\n",
            ),
        );
        // The indel is common (30%); gnomAD writes its contigs with a "chr" prefix and the cache must still match.
        cache_frequency(&conn, "chr6", 1000, "AGT", "A", 0.30, "remote_vcf_hit");
        // The SNV is rare.
        cache_frequency(&conn, "6", 2000, "C", "T", 0.00001, "remote_vcf_hit");
        let (discovery, warnings) = scan(&conn, &provenance("GRCh38", "VCF"));
        let common = discovery.associations.iter().find(|item| item.variation_id == "5001").unwrap();
        assert_eq!(common.plausibility, "too_common_for_disease");
        assert_eq!(common.allele_frequency, Some(0.30));
        assert_ne!(common.relevance, "may_be_relevant", "a too-common variant must never read as relevant");
        let rare = discovery.associations.iter().find(|item| item.variation_id == "5002").unwrap();
        // An rsID-bearing SNV the bundled table could not check becomes "plausible" once gnomAD shows it is rare.
        assert_eq!(rare.plausibility, "plausible");
        assert_eq!(rare.allele_frequency, Some(0.00001));
        assert!(warnings.is_empty(), "frequency was available for every matched variant: {warnings:?}");
    }

    #[test]
    fn matched_variants_without_a_cached_frequency_are_reported_as_unchecked_not_as_rare() {
        let conn = fixture();
        add_gnomad_cache(&conn);
        import_vcf(
            &conn,
            concat!(
                "6\t1000\t.\tAGT\tA\t50\tPASS\t.\tGT\t0/1\n",
                "6\t2000\trs999\tC\tT\t50\tPASS\t.\tGT\t0/1\n",
            ),
        );
        // Only a failed lookup is cached for the indel: it does not count as a frequency.
        cache_frequency(&conn, "6", 1000, "AGT", "A", 0.9, "network_error");
        cache_frequency(&conn, "6", 2000, "C", "T", 0.00001, "remote_vcf_hit");
        let (discovery, warnings) = scan(&conn, &provenance("GRCh38", "VCF"));
        let indel = discovery.associations.iter().find(|item| item.variation_id == "5001").unwrap();
        assert_eq!(indel.plausibility, "sequenced_call");
        assert_eq!(indel.allele_frequency, None);
        assert_eq!(warnings.len(), 1);
        assert!(warnings[0].contains("1 of 2"), "{warnings:?}");
    }

    #[test]
    fn hit_loci_for_the_frequency_lookup_are_distinct_and_grch38_only() {
        let conn = fixture();
        import_vcf(
            &conn,
            concat!(
                "6\t1000\t.\tAGT\tA\t50\tPASS\t.\tGT\t0/1\n",
                "6\t2000\trs999\tC\tT\t50\tPASS\t.\tGT\t1/1\n",
                "6\t1001\t.\tG\tT\t50\tPASS\t.\tGT\t0/1\n",
            ),
        );
        let loci = sequencing::sequencing_hit_loci(&conn, 1, Some(&provenance("GRCh38", "VCF"))).unwrap();
        assert_eq!(loci.len(), 2);
        assert!(loci.iter().any(|item| item.position == 1000 && item.reference == "AGT" && item.alternate == "A"));
        assert!(sequencing::sequencing_hit_loci(&conn, 1, Some(&provenance("GRCh37", "VCF"))).unwrap().is_empty());
        assert!(sequencing::sequencing_hit_loci(&conn, 1, Some(&provenance("GRCh38", "AncestryDNA"))).unwrap().is_empty());
    }

    fn add_structural_tables(conn: &Connection) {
        conn.execute_batch(
            "CREATE TABLE clinvar.clinvar_structural (
                variation_id TEXT, gene_symbol TEXT, sv_class TEXT, chromosome TEXT, start INTEGER, stop INTEGER,
                assembly TEXT, clinical_significance TEXT, review_status TEXT, origin_simple TEXT
             );
             CREATE TABLE structural_variants (
                sample_id INTEGER, chromosome TEXT, start_position INTEGER, end_position INTEGER, kind TEXT,
                copies INTEGER, ploidy INTEGER
             );
             INSERT INTO clinvar.clinvar_structural VALUES
               ('7001', 'SYNGAP1', 'loss', '6', 100000, 200000, 'GRCh38', 'Pathogenic', 'criteria provided, single submitter', 'germline'),
               ('7002', 'SYNGAP1', 'gain', '6', 100000, 200000, 'GRCh38', 'Pathogenic', 'criteria provided, single submitter', 'germline'),
               ('7003', 'SYNGAP1', 'loss', '6', 150000, 150100, 'GRCh38', 'Pathogenic', 'criteria provided, single submitter', 'germline'),
               ('7004', 'SYNGAP1', 'loss', '6', 100000, 200000, 'GRCh37', 'Pathogenic', 'criteria provided, single submitter', 'germline');
             INSERT INTO clinvar_submissions.clinvar_submissions VALUES
               ('SCV000000201.1', '7001', 'Pathogenic', 'MedGen:C1 (x)', 'Synthetic deletion syndrome', 'criteria provided, single submitter', '2026-01-01', 'germline:1', 'NA', '-'),
               ('SCV000000202.1', '7002', 'Pathogenic', 'MedGen:C1 (x)', 'Synthetic duplication syndrome', 'criteria provided, single submitter', '2026-01-01', 'germline:1', 'NA', '-'),
               ('SCV000000203.1', '7003', 'Pathogenic', 'MedGen:C1 (x)', 'Synthetic small deletion', 'criteria provided, single submitter', '2026-01-01', 'germline:1', 'NA', '-');",
        )
        .unwrap();
    }

    fn file_structural(conn: &Connection, chromosome: &str, start: i64, end: i64, kind: &str, copies: i64) {
        conn.execute(
            "INSERT INTO structural_variants VALUES (1, ?1, ?2, ?3, ?4, ?5, 2)",
            rusqlite::params![chromosome, start, end, kind, copies],
        )
        .unwrap();
    }

    #[test]
    fn a_file_deletion_matches_a_clinvar_deletion_by_reciprocal_overlap_and_direction() {
        let conn = fixture();
        add_structural_tables(&conn);
        // 90% of the ClinVar deletion and 100% of itself: a match (7001). It overlaps the tiny 7003 negligibly.
        file_structural(&conn, "6", 105_000, 195_000, "loss", 1);
        // A duplication over the same region must not match the deletion; no ClinVar duplication overlaps 7002 here
        // because the file's gain sits elsewhere.
        file_structural(&conn, "6", 300_000, 400_000, "gain", 1);
        // Covers ClinVar's deletion but is nine times longer: reciprocal overlap far below the bar.
        file_structural(&conn, "6", 100_000, 1_000_000, "loss", 1);
        let (discovery, warnings) = scan(&conn, &provenance("GRCh38", "VCF"));
        assert!(warnings.is_empty(), "{warnings:?}");
        assert_eq!(discovery.exact_variant_count, 1);
        let item = &discovery.associations[0];
        assert_eq!(item.variation_id, "7001");
        assert_eq!(item.gene_symbol.as_deref(), Some("SYNGAP1"));
        assert_eq!(item.condition, "Synthetic deletion syndrome");
        assert_eq!(item.plausibility, "sequenced_call");
        assert_eq!(item.alt_allele_copies, 1);
        assert!(item.origin_status.starts_with("Structural match: your file's deletion overlaps"), "{}", item.origin_status);
        // Dominant gene, one copy, pathogenic consensus.
        assert_eq!(item.relevance, "may_be_relevant");
        // The GRCh37 record, the wrong-direction duplication and the tiny deletion never become findings.
        assert!(discovery.associations.iter().all(|a| !["7002", "7003", "7004"].contains(&a.variation_id.as_str())));
    }

    #[test]
    fn a_duplication_only_matches_a_clinvar_duplication_and_an_old_index_gets_a_refresh_notice() {
        let conn = fixture();
        add_structural_tables(&conn);
        file_structural(&conn, "6", 100_000, 200_000, "gain", 2);
        let (discovery, _) = scan(&conn, &provenance("GRCh38", "VCF"));
        assert_eq!(discovery.associations.len(), 1);
        assert_eq!(discovery.associations[0].variation_id, "7002");
        assert_eq!(discovery.associations[0].alt_allele_copies, 2);

        // An index built before structural matching has no `clinvar_structural` table.
        conn.execute("DROP TABLE clinvar.clinvar_structural", []).unwrap();
        let (discovery, warnings) = scan(&conn, &provenance("GRCh38", "VCF"));
        assert!(discovery.associations.is_empty());
        assert!(warnings.iter().any(|w| w.contains("predates structural matching")), "{warnings:?}");
    }

    #[test]
    fn matching_uses_the_files_own_assembly_and_refuses_an_unknown_one() {
        let conn = fixture();
        import_vcf(&conn, "6\t9999\t.\tAGT\tA\t50\tPASS\t.\tGT\t0/1\n");
        // Same coordinates only exist for GRCh37 in the fixture.
        let (hit, _) = scan(&conn, &provenance("GRCh37", "VCF"));
        assert_eq!(hit.exact_variant_count, 1);
        let (miss, _) = scan(&conn, &provenance("GRCh38", "VCF"));
        assert_eq!(miss.exact_variant_count, 0);
        let (unknown, _) = scan(&conn, &provenance("Unknown", "VCF"));
        assert_eq!(unknown.association_count, 0);
        assert!(unknown.allele_orientation.starts_with("Unverified assembly"));
    }

    #[test]
    fn warns_when_the_clinvar_index_has_no_variants_without_rsids() {
        let conn = fixture();
        conn.execute("DELETE FROM clinvar.clinvar_reference WHERE rsid = ''", []).unwrap();
        import_vcf(&conn, "6\t2000\trs999\tC\tT\t50\tPASS\t.\tGT\t0/1\n");
        let (_, warnings) = scan(&conn, &provenance("GRCh38", "VCF"));
        assert_eq!(warnings.len(), 1);
        assert!(warnings[0].contains("Refresh ClinVar"));
    }

    #[test]
    fn two_copies_of_a_dominant_gene_variant_in_a_haploid_x_call_is_hemizygous_not_a_carrier() {
        let conn = fixture();
        conn.execute_batch(
            "INSERT INTO clinvar.clinvar_reference VALUES
               ('', '6001', 'XGENE', 'X', 500, 'C', 'T', 'Pathogenic', 'criteria provided, single submitter', 'germline', 'GRCh38');
             INSERT INTO clinvar_submissions.clinvar_submissions VALUES
               ('SCV000000201.1', '6001', 'Pathogenic', 'MedGen:C3 (z)', 'Synthetic X-linked disorder', 'criteria provided, single submitter', '2026-01-01', 'germline:1', 'NA', '-');
             INSERT INTO clingen_gene_validity VALUES ('XGENE', 'synthetic X-linked disorder', 'Definitive', 'HGNC:1', 'XL', '');",
        )
        .unwrap();
        import_vcf(&conn, "X\t500\t.\tC\tT\t50\tPASS\t.\tGT\t1\n");
        let (discovery, _) = scan(&conn, &provenance("GRCh38", "VCF"));
        let item = &discovery.associations[0];
        assert_eq!(item.alt_allele_copies, 2);
        assert_eq!(item.relevance, "may_be_relevant");
    }

    /// Manual end-to-end check against a real ClinVar index, skipped unless asked for. Needs
    /// `GENOMICS_SPIKE_DIR` (filtered public ClinVar summaries, a ClinGen CSV and `spike.vcf` from the spike-in
    /// preparation script) and `GENOMICS_VCF_BENCH` (a public base VCF such as GIAB HG001). It imports the catalogs
    /// with the production importers, imports base plus planted variants as one sequencing profile, runs the
    /// production scan and gene screen, and prints `HIT` / `SCREEN` lines for the preparation script to score.
    #[test]
    #[ignore = "manual: needs GENOMICS_SPIKE_DIR and GENOMICS_VCF_BENCH"]
    fn spike_in_against_a_real_clinvar_index() {
        let (Ok(dir), Ok(base)) = (std::env::var("GENOMICS_SPIKE_DIR"), std::env::var("GENOMICS_VCF_BENCH")) else {
            return;
        };
        let dir = std::path::PathBuf::from(dir);
        let data_dir = std::env::temp_dir().join(format!("dna_tools_spike_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&data_dir);
        std::fs::create_dir_all(&data_dir).unwrap();
        let mut registry = crate::db::connect(data_dir.join("user_genome.db")).unwrap();
        registry
            .execute(
                "CREATE TABLE IF NOT EXISTS samples (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE,
                    genetic_sex TEXT DEFAULT 'Unknown', imported_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )",
                [],
            )
            .unwrap();
        crate::db::ensure_catalog_db_attached(&registry, &data_dir, "clinvar").unwrap();
        crate::db::ensure_catalog_db_attached(&registry, &data_dir, "clingen").unwrap();

        let started = Instant::now();
        let clinvar_rows =
            crate::offline::import_clinvar::import_clinvar_variant_summary(&registry, &dir.join("variant_summary.txt.gz"), None)
                .unwrap();
        let submission_rows = crate::offline::import_clinvar_submission::import_clinvar_submission_summary(
            &data_dir,
            &dir.join("submission_summary.txt.gz"),
            None,
        )
        .unwrap();
        let clingen_rows =
            crate::offline::import_clingen::import_clingen_gene_validity(&registry, &dir.join("gene-validity.csv")).unwrap();
        println!(
            "SPIKE catalogs: {clinvar_rows} ClinVar rows, {submission_rows} submissions, {clingen_rows} ClinGen rows in {:.0}s",
            started.elapsed().as_secs_f64()
        );

        let base = crate::vcf::parse_vcf_file(std::path::Path::new(&base), &|_| {}).unwrap();
        let spike = crate::vcf::parse_vcf_file(&dir.join("spike.vcf"), &|_| {}).unwrap();
        let mut variants = base.variants;
        variants.extend(spike.variants);
        let provenance = ImportProvenance::new("spike".into(), "spike.vcf".into(), "spike".into(), base.diagnostics);
        let sample_id = crate::db::import_genome_with_sequence_variants(
            &mut registry,
            &data_dir,
            "Spike",
            &[],
            &variants,
            &[],
            None,
            None,
            Some(provenance.clone()),
            |_, _| {},
        )
        .expect("import the combined sequencing profile");
        let sample = crate::db::connect_sample(&data_dir, sample_id).expect("open the sample database");

        let mut warnings = Vec::new();
        let scan_started = Instant::now();
        // Timing trace: one line per status change and per 500k variants scanned.
        let mut last_trace = (String::new(), u64::MAX);
        let mut discovery = fetch_sequencing_clinvar_discovery(
            &sample,
            sample_id,
            Some(&provenance),
            FrequencyGuard::bundled(),
            &mut |progress: ReportProgress| {
                let bucket = (progress.status.to_string(), progress.current / 500_000);
                if bucket != last_trace {
                    println!("PROG\t{:.1}s\t{}\t{}/{}", scan_started.elapsed().as_secs_f64(), progress.status, progress.current, progress.total);
                    last_trace = bucket;
                }
            },
            Instant::now(),
            &mut warnings,
        )
        .unwrap();
        println!(
            "SPIKE scan: {:.1}s, {} variants scanned, {} exact variants, {} associations, warnings {warnings:?}",
            scan_started.elapsed().as_secs_f64(),
            discovery.genotypes_scanned,
            discovery.exact_variant_count,
            discovery.association_count
        );
        for item in &discovery.associations {
            println!(
                "HIT\t{}\t{}\t{}\t{}\t{}",
                item.variation_id,
                item.gene_symbol.clone().unwrap_or_default(),
                item.alt_allele_copies,
                item.relevance,
                item.plausibility
            );
        }

        let template: ReportTemplate = serde_json::from_value(serde_json::json!({
            "title": "t", "description": "d",
            "sections": [{ "name": "Panel", "markers": [{
                "rsid": "PANEL_SPIKE", "gene": "SYNGAP1/SCN2A/CHD8/SHANK3/STXBP1/ARID1B/MECP2/BRCA1/BRCA2/TSC2/CFTR/HBB/ANKRD11/SCN1A",
                "effect_allele": "ANY_CLINICALLY_CONFIRMED_PLP", "impact": "x", "evidence_tier": "A_clinically_actionable_gene_panel",
                "interpretation": "x", "do_not_claim": [], "confirm_with": [], "effect_direction": "no_claim",
                "variant_type": "gene_panel"
            }]}]
        }))
        .unwrap();
        attach_gene_screen(&sample, sample_id, Some(&provenance), &template, &mut discovery);
        if let Some(screen) = &discovery.gene_screen {
            println!("SPIKE gene screen: {} genes, {} with findings", screen.genes_screened, screen.genes_with_findings);
            for entry in screen.entries.iter().filter(|entry| entry.curated) {
                println!(
                    "SCREEN\t{}\t{}\t{}\t{}\t{}\t{}",
                    entry.gene, entry.status, entry.known_variants, entry.testable_variants, entry.carried_variants, entry.carrier_only
                );
            }
        }
        drop(sample);
        drop(registry);
        let _ = std::fs::remove_dir_all(&data_dir);
    }

    #[test]
    fn array_profiles_are_not_sequencing_profiles() {
        assert!(!sequencing::is_sequencing_profile(Some(&provenance("GRCh37", "AncestryDNA"))));
        assert!(!sequencing::is_sequencing_profile(None));
    }

    #[test]
    fn the_gene_screen_reports_a_found_variant_for_a_sequencing_profile() {
        let conn = fixture();
        import_vcf(&conn, "6\t1000\t.\tAGT\tA\t50\tPASS\t.\tGT:DP:GQ\t0/1:40:99\n");
        let provenance = provenance("GRCh38", "VCF");
        let (mut discovery, _) = scan(&conn, &provenance);
        let template: ReportTemplate = serde_json::from_value(serde_json::json!({
            "title": "t", "description": "d",
            "sections": [{ "name": "Neuropsych", "markers": [{
                "rsid": "PANEL_RARE_NEURODEVELOPMENTAL_VARIANTS", "gene": "SYNGAP1/CHD8",
                "effect_allele": "ANY_CLINICALLY_CONFIRMED_PLP", "impact": "x", "evidence_tier": "A_clinically_actionable_gene_panel",
                "interpretation": "x", "do_not_claim": [], "confirm_with": [], "effect_direction": "no_claim",
                "variant_type": "gene_panel"
            }]}]
        }))
        .unwrap();
        attach_gene_screen(&conn, 1, Some(&provenance), &template, &mut discovery);
        let screen = discovery.gene_screen.expect("gene screen");
        assert_eq!(screen.source, "sequencing");
        let syngap1 = screen.entries.iter().find(|entry| entry.gene == "SYNGAP1").unwrap();
        assert_eq!(syngap1.status, "variant_found");
        assert_eq!(syngap1.carried_variants, 1);
        assert!(!syngap1.carrier_only);
        assert_eq!(syngap1.known_variants, 2);
        // A panel gene with nothing in ClinVar is still listed, honestly.
        let chd8 = screen.entries.iter().find(|entry| entry.gene == "CHD8").unwrap();
        assert_eq!(chd8.status, "no_reference");
    }
}
