// ./src-tauri/src/research/gnomad/variants.rs
/*
Module Docstring:
Purpose: Look up gnomAD population frequency for exact variants identified by position and alleles, as opposed to the
rsID-keyed array paths. Used for the ClinVar matches in a sequencing file, most of which are indels or variants without
an rsID that the bundled ClinVar-VCF frequency table cannot cover.
Responsibilities:
- Skip variants already in the local gnomAD cache, so a repeated report makes no network request.
- Query the configured gnomAD source (remote indexed VCF, local VCF or GraphQL) for the rest, bounded by a cap.
- Report how many variants were already cached, newly fetched, or unavailable.
Privacy: only chromosome, position and alleles of ClinVar-matched variants are sent, never the rest of the genome, and
nothing is sent when gnomAD lookups are disabled in Settings.
*/

use super::cache::cached_frequency_for_variant;
use super::config::load_effective_gnomad_config;
use super::lookup::get_gnomad_context;
use super::types::GnomadLookupRequest;
use serde::Serialize;
use std::path::Path;

/// Most variants looked up in one report, so a file with an unusually large number of matches cannot stall it.
pub const MAX_VARIANT_LOOKUPS: usize = 250;

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct VariantFrequencyQuery {
    pub chrom: String,
    pub pos: i64,
    pub ref_allele: String,
    pub alt_allele: String,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
pub struct VariantFrequencySummary {
    /// False when gnomAD lookups are switched off, in which case nothing was requested.
    pub enabled: bool,
    pub requested: usize,
    pub already_cached: usize,
    pub fetched: usize,
    /// Looked up but gnomAD returned no usable frequency (absent from gnomAD, offline, or an unsupported contig).
    pub unavailable: usize,
    /// Not looked up because the per-report cap was reached.
    pub over_cap: usize,
}

/// Fill the gnomAD cache for `queries`. `on_progress(done, total)` is called after each lookup.
pub async fn prefetch_variant_frequencies<F>(
    db_path: &Path,
    data_dir: &Path,
    sample_id: i64,
    queries: &[VariantFrequencyQuery],
    mut on_progress: F,
) -> VariantFrequencySummary
where
    F: FnMut(usize, usize),
{
    let mut summary = VariantFrequencySummary { requested: queries.len(), ..VariantFrequencySummary::default() };
    if queries.is_empty() {
        return summary;
    }
    match load_effective_gnomad_config(db_path, data_dir).await {
        Ok(config) if config.enabled => summary.enabled = true,
        _ => return summary,
    }
    let Ok(conn) = crate::db::connect(db_path) else {
        summary.unavailable = queries.len();
        return summary;
    };
    let mut pending = Vec::new();
    for query in queries {
        if cached_frequency_for_variant(&conn, &query.chrom, query.pos, &query.ref_allele, &query.alt_allele).is_some() {
            summary.already_cached += 1;
        } else {
            pending.push(query);
        }
    }
    drop(conn);
    if pending.len() > MAX_VARIANT_LOOKUPS {
        summary.over_cap = pending.len() - MAX_VARIANT_LOOKUPS;
        pending.truncate(MAX_VARIANT_LOOKUPS);
    }
    let total = pending.len();
    for (index, query) in pending.into_iter().enumerate() {
        let context = get_gnomad_context(
            db_path,
            data_dir,
            GnomadLookupRequest {
                sample_id,
                rsid: format!("{}:{}:{}:{}", query.chrom, query.pos, query.ref_allele, query.alt_allele),
                chrom_grch38: Some(query.chrom.clone()),
                pos_grch38: Some(query.pos),
                reference_allele: Some(query.ref_allele.clone()),
                alternate_allele: Some(query.alt_allele.clone()),
                genotype: None,
                dataset: None,
                release: None,
                source_mode: None,
                force_refresh: None,
            },
        )
        .await;
        if context.best_af().is_some() {
            summary.fetched += 1;
        } else {
            summary.unavailable += 1;
        }
        on_progress(index + 1, total);
    }
    summary
}
