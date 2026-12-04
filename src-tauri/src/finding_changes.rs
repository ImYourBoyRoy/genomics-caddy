// ./src-tauri/src/finding_changes.rs
/*
Module Docstring:
Purpose: "What changed since last time" for a profile's ClinVar findings. ClinVar reclassifies variants every month, so
a result that was a variant of uncertain significance last year can become likely pathogenic without the person's DNA
changing at all. This module keeps a small local snapshot of the findings each profile had, and after a ClinVar
refresh reports which findings are new, which were reclassified, and which are no longer listed.
Responsibilities:
- Reduce a discovery's associations to one row per ClinVar variation (id, gene, conditions, classification).
- Diff two such sets (pure, unit-tested).
- Persist the snapshot in the profile's own database and keep the latest diff until the next ClinVar refresh, so a
  second report on the same ClinVar index still shows what the last refresh changed.
Privacy: stores ClinVar variation ids, gene symbols, condition names and classifications only, never alleles or
genotypes, in the profile database that already holds the raw data. Nothing leaves the device.
*/
use crate::report::{GenomeWideClinVarAssociation, GenomeWideClinVarDiscovery};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

/// One ClinVar variation as the person's file matched it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SnapshotFinding {
    pub variation_id: String,
    pub gene: String,
    pub condition: String,
    pub classification: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReclassifiedFinding {
    pub variation_id: String,
    pub gene: String,
    pub condition: String,
    pub before: String,
    pub after: String,
}

/// What a ClinVar refresh changed for this profile. Empty lists with `compared_with` set mean "refreshed, nothing
/// about your findings changed".
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct FindingChanges {
    /// When the findings being compared against were recorded.
    pub compared_with: String,
    pub new_findings: Vec<SnapshotFinding>,
    pub reclassified: Vec<ReclassifiedFinding>,
    /// Findings the earlier ClinVar listed that the current one no longer lists as a disease-linked match.
    pub no_longer_listed: Vec<SnapshotFinding>,
}

impl FindingChanges {
    pub fn is_empty(&self) -> bool {
        self.new_findings.is_empty() && self.reclassified.is_empty() && self.no_longer_listed.is_empty()
    }
}

/// One row per ClinVar variation, with every condition named for it and its classification.
pub fn snapshot_of(associations: &[GenomeWideClinVarAssociation]) -> Vec<SnapshotFinding> {
    let mut by_variation: BTreeMap<String, (String, BTreeSet<String>, String)> = BTreeMap::new();
    for item in associations {
        if item.variation_id.is_empty() {
            continue;
        }
        let entry = by_variation.entry(item.variation_id.clone()).or_default();
        if entry.0.is_empty() {
            entry.0 = item.gene_symbol.clone().unwrap_or_default();
        }
        if !item.condition.trim().is_empty() {
            entry.1.insert(item.condition.trim().to_string());
        }
        if entry.2.is_empty() {
            entry.2 = item.variant_summary_clinical_significance.trim().to_string();
        }
    }
    by_variation
        .into_iter()
        .map(|(variation_id, (gene, conditions, classification))| SnapshotFinding {
            variation_id,
            gene,
            condition: conditions.into_iter().collect::<Vec<_>>().join("; "),
            classification,
        })
        .collect()
}

/// Differences between an earlier and the current set of findings. Only classification changes count as
/// reclassification; condition-name and submitter churn is not a change in what a result means.
pub fn diff_findings(compared_with: &str, before: &[SnapshotFinding], after: &[SnapshotFinding]) -> FindingChanges {
    let old: BTreeMap<&str, &SnapshotFinding> = before.iter().map(|item| (item.variation_id.as_str(), item)).collect();
    let new: BTreeMap<&str, &SnapshotFinding> = after.iter().map(|item| (item.variation_id.as_str(), item)).collect();
    let mut changes = FindingChanges { compared_with: compared_with.to_string(), ..FindingChanges::default() };
    for (id, current) in &new {
        match old.get(id) {
            None => changes.new_findings.push((*current).clone()),
            Some(previous) if previous.classification != current.classification => {
                changes.reclassified.push(ReclassifiedFinding {
                    variation_id: current.variation_id.clone(),
                    gene: current.gene.clone(),
                    condition: current.condition.clone(),
                    before: previous.classification.clone(),
                    after: current.classification.clone(),
                });
            }
            Some(_) => {}
        }
    }
    for (id, previous) in &old {
        if !new.contains_key(id) {
            changes.no_longer_listed.push((*previous).clone());
        }
    }
    changes
}

/// Identity of the installed ClinVar index (size and modification time of its file). A refresh replaces the file, so
/// this changes exactly when ClinVar was updated. Empty when the index is not a file (for example in tests).
pub fn clinvar_fingerprint(conn: &Connection) -> String {
    let path: Option<String> = conn
        .query_row("SELECT file FROM pragma_database_list() WHERE name = 'clinvar'", [], |row| row.get(0))
        .ok();
    let Some(path) = path.filter(|text| !text.is_empty()) else {
        return String::new();
    };
    let Ok(meta) = std::fs::metadata(&path) else {
        return String::new();
    };
    let modified = meta
        .modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs())
        .unwrap_or(0);
    format!("{}:{modified}", meta.len())
}

/// Compares this scan with the profile's last recorded one, records the new snapshot when ClinVar changed, and returns
/// what changed. `None` the first time (a baseline is recorded) and when the ClinVar index identity is unknown.
pub fn track_changes(
    conn: &Connection,
    sample_id: i64,
    discovery: &GenomeWideClinVarDiscovery,
    fingerprint: &str,
    now: &str,
) -> Option<FindingChanges> {
    // No comparison is honest when the scan could not match (unverified assembly), or when the list was capped so a
    // finding could look "no longer listed" only because it was cut.
    if !discovery.local_index_ready
        || fingerprint.is_empty()
        || discovery.allele_orientation.starts_with("Unverified")
        || discovery.omitted_association_count > 0
    {
        return None;
    }
    let current = snapshot_of(&discovery.associations);
    let stored: Option<(String, String, String)> = conn
        .query_row(
            "SELECT taken_at, clinvar_fingerprint, changes_json FROM finding_snapshot_meta WHERE sample_id = ?1",
            [sample_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .ok();

    let (changes, replace) = match stored {
        None => (None, true),
        // Same ClinVar as the last scan: keep showing what the last refresh changed.
        Some((_, previous, json)) if previous == fingerprint => (serde_json::from_str::<FindingChanges>(&json).ok(), false),
        Some((taken_at, _, _)) => {
            let before = load_snapshot(conn, sample_id)?;
            (Some(diff_findings(&taken_at, &before, &current)), true)
        }
    };
    if replace {
        let json = changes.as_ref().and_then(|item| serde_json::to_string(item).ok()).unwrap_or_default();
        if let Err(error) = save_snapshot(conn, sample_id, &current, fingerprint, now, &json) {
            eprintln!("Could not record the findings snapshot: {error}");
        }
    }
    changes
}

fn load_snapshot(conn: &Connection, sample_id: i64) -> Option<Vec<SnapshotFinding>> {
    let mut statement = conn
        .prepare("SELECT variation_id, gene, condition, classification FROM finding_snapshot WHERE sample_id = ?1")
        .ok()?;
    let rows = statement
        .query_map([sample_id], |row| {
            Ok(SnapshotFinding { variation_id: row.get(0)?, gene: row.get(1)?, condition: row.get(2)?, classification: row.get(3)? })
        })
        .ok()?;
    Some(rows.filter_map(Result::ok).collect())
}

fn save_snapshot(
    conn: &Connection,
    sample_id: i64,
    findings: &[SnapshotFinding],
    fingerprint: &str,
    now: &str,
    changes_json: &str,
) -> rusqlite::Result<()> {
    conn.execute_batch("BEGIN")?;
    let result = (|| {
        conn.execute("DELETE FROM finding_snapshot WHERE sample_id = ?1", [sample_id])?;
        let mut insert = conn.prepare(
            "INSERT OR REPLACE INTO finding_snapshot (sample_id, variation_id, gene, condition, classification)
             VALUES (?1, ?2, ?3, ?4, ?5)",
        )?;
        for item in findings {
            insert.execute(params![sample_id, item.variation_id, item.gene, item.condition, item.classification])?;
        }
        conn.execute(
            "INSERT OR REPLACE INTO finding_snapshot_meta (sample_id, taken_at, clinvar_fingerprint, changes_json)
             VALUES (?1, ?2, ?3, ?4)",
            params![sample_id, now, fingerprint, changes_json],
        )?;
        Ok(())
    })();
    match result {
        Ok(()) => conn.execute_batch("COMMIT"),
        Err(error) => {
            let _ = conn.execute_batch("ROLLBACK");
            Err(error)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn finding(id: &str, gene: &str, condition: &str, classification: &str) -> SnapshotFinding {
        SnapshotFinding {
            variation_id: id.into(),
            gene: gene.into(),
            condition: condition.into(),
            classification: classification.into(),
        }
    }

    fn association(id: &str, gene: &str, condition: &str, classification: &str) -> GenomeWideClinVarAssociation {
        GenomeWideClinVarAssociation {
            association_is: "variant_condition_summary".into(),
            association_scope: "variant".into(),
            condition: condition.into(),
            rsid: String::new(),
            gene_symbol: Some(gene.into()),
            variation_id: id.into(),
            scv_accession: "SCV1".into(),
            clinical_significance: classification.into(),
            variant_summary_clinical_significance: classification.into(),
            review_status: "criteria provided, single submitter".into(),
            last_evaluated: None,
            allele_match: "matched".into(),
            origin_status: "germline".into(),
            variant_summary_conflict: false,
            source_url: String::new(),
            alt_allele_copies: 1,
            plausibility: "sequenced_call".into(),
            allele_frequency: None,
            inheritance: Vec::new(),
            relevance: "may_be_relevant".into(),
        }
    }

    #[test]
    fn a_snapshot_has_one_row_per_variation_with_all_its_conditions() {
        let rows = snapshot_of(&[
            association("1", "GENE1", "Condition B", "Pathogenic"),
            association("1", "GENE1", "Condition A", "Pathogenic"),
            association("2", "GENE2", "Other", "Likely pathogenic"),
        ]);
        assert_eq!(rows, vec![
            finding("1", "GENE1", "Condition A; Condition B", "Pathogenic"),
            finding("2", "GENE2", "Other", "Likely pathogenic"),
        ]);
    }

    #[test]
    fn the_diff_separates_new_reclassified_and_dropped_findings_and_ignores_everything_else() {
        let before = vec![
            finding("1", "A", "x", "Uncertain significance"),
            finding("2", "B", "y", "Pathogenic"),
            finding("3", "C", "z", "Pathogenic"),
        ];
        let after = vec![
            finding("1", "A", "x", "Likely pathogenic"),
            finding("2", "B", "renamed condition", "Pathogenic"),
            finding("4", "D", "w", "Pathogenic"),
        ];
        let changes = diff_findings("2026-01-01T00:00:00Z", &before, &after);
        assert_eq!(changes.compared_with, "2026-01-01T00:00:00Z");
        assert_eq!(changes.new_findings, vec![finding("4", "D", "w", "Pathogenic")]);
        assert_eq!(changes.reclassified.len(), 1);
        assert_eq!((changes.reclassified[0].before.as_str(), changes.reclassified[0].after.as_str()), ("Uncertain significance", "Likely pathogenic"));
        assert_eq!(changes.no_longer_listed, vec![finding("3", "C", "z", "Pathogenic")]);
        assert!(diff_findings("t", &after, &after).is_empty());
    }

    fn profile_connection() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE finding_snapshot (
                sample_id INTEGER NOT NULL, variation_id TEXT NOT NULL, gene TEXT NOT NULL DEFAULT '',
                condition TEXT NOT NULL DEFAULT '', classification TEXT NOT NULL DEFAULT '',
                PRIMARY KEY (sample_id, variation_id)
             ) WITHOUT ROWID;
             CREATE TABLE finding_snapshot_meta (
                sample_id INTEGER PRIMARY KEY, taken_at TEXT NOT NULL, clinvar_fingerprint TEXT NOT NULL,
                changes_json TEXT NOT NULL DEFAULT ''
             );",
        )
        .unwrap();
        conn
    }

    fn discovery(associations: Vec<GenomeWideClinVarAssociation>) -> GenomeWideClinVarDiscovery {
        GenomeWideClinVarDiscovery { local_index_ready: true, associations, ..GenomeWideClinVarDiscovery::default() }
    }

    #[test]
    fn the_first_scan_records_a_baseline_and_a_clinvar_refresh_reports_what_changed_until_the_next_one() {
        let conn = profile_connection();
        let first = discovery(vec![
            association("1", "A", "x", "Uncertain significance"),
            association("3", "C", "z", "Pathogenic"),
        ]);
        assert!(track_changes(&conn, 1, &first, "100:1", "2026-01-01").is_none(), "nothing to compare with yet");

        // Same ClinVar: still nothing to report, and the baseline is untouched.
        assert!(track_changes(&conn, 1, &first, "100:1", "2026-01-02").is_none());

        // ClinVar refreshed: a reclassification, a newly matched variant and a dropped one.
        let second = discovery(vec![
            association("1", "A", "x", "Likely pathogenic"),
            association("4", "D", "w", "Pathogenic"),
        ]);
        let changes = track_changes(&conn, 1, &second, "200:2", "2026-02-01").expect("changes after a refresh");
        assert_eq!(changes.compared_with, "2026-01-01");
        assert_eq!(changes.new_findings.len(), 1);
        assert_eq!(changes.reclassified.len(), 1);
        assert_eq!(changes.no_longer_listed.len(), 1);

        // A later report on the same ClinVar keeps showing the same changes instead of losing them.
        let again = track_changes(&conn, 1, &second, "200:2", "2026-02-02").expect("changes persist");
        assert_eq!(again, changes);

        // Another refresh with no effect on this profile reports an honest empty comparison.
        let third = track_changes(&conn, 1, &second, "300:3", "2026-03-01").expect("empty comparison");
        assert!(third.is_empty());
        assert_eq!(third.compared_with, "2026-02-01");
    }

    #[test]
    fn an_unknown_clinvar_identity_or_missing_index_records_nothing() {
        let conn = profile_connection();
        let found = discovery(vec![association("1", "A", "x", "Pathogenic")]);
        assert!(track_changes(&conn, 1, &found, "", "t").is_none());
        let not_ready = GenomeWideClinVarDiscovery { local_index_ready: false, ..GenomeWideClinVarDiscovery::default() };
        assert!(track_changes(&conn, 1, &not_ready, "100:1", "t").is_none());
        let capped = GenomeWideClinVarDiscovery { omitted_association_count: 3, ..discovery(Vec::new()) };
        assert!(track_changes(&conn, 1, &capped, "100:1", "t").is_none());
        let unverified = GenomeWideClinVarDiscovery {
            allele_orientation: "Unverified assembly; exact ClinVar matching unavailable".into(),
            ..discovery(Vec::new())
        };
        assert!(track_changes(&conn, 1, &unverified, "100:1", "t").is_none());
        let stored: i64 = conn.query_row("SELECT COUNT(*) FROM finding_snapshot_meta", [], |row| row.get(0)).unwrap();
        assert_eq!(stored, 0);
    }
}
