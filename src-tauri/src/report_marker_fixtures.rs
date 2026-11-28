//! Synthetic-genotype regression over every shipped marker pack.
//!
//! For each pack marker the test inserts genotypes built from the marker's own forward-strand allele
//! set (both homozygotes, the heterozygote, reversed strand, an invalid call, and a missing call) and
//! checks the engine against a deliberately simple oracle: count the forward effect letter in the
//! genotype that was inserted. The oracle shares no code with the engine, so it catches engine and
//! pack-format regressions across the whole catalogue. It does NOT check that a curated effect allele
//! is biologically correct: that needs independent evidence (see `markerPackAlleles.test.ts`, the GWAS
//! Catalog screen and the strand-basis fields). Only synthetic data is used.

use crate::report::{generate_report, MarkerDefinition, ReportTemplate, SectionDefinition};
use rusqlite::Connection;
use serde::Deserialize;
use std::collections::{BTreeMap, HashMap};
use std::path::PathBuf;

#[derive(Deserialize)]
struct Manifest {
    packs: Vec<ManifestPack>,
}
#[derive(Deserialize)]
struct ManifestPack {
    id: String,
}
#[derive(Deserialize)]
struct Pack {
    markers: Vec<MarkerDefinition>,
}
#[derive(Deserialize)]
struct Callability {
    variant_type_registry: HashMap<String, CallabilityEntry>,
}
#[derive(Deserialize)]
struct CallabilityEntry {
    scoring_policy: String,
}

fn pack_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../src/lib/marker-packs")
}

fn comp(base: char) -> char {
    match base {
        'A' => 'T',
        'T' => 'A',
        'C' => 'G',
        'G' => 'C',
        other => other,
    }
}

fn is_palindromic(set: &[String]) -> bool {
    set.len() == 2
        && matches!(
            (set[0].as_str(), set[1].as_str()),
            ("A", "T") | ("T", "A") | ("C", "G") | ("G", "C")
        )
}

/// The oracle's view of a marker.
struct Facts {
    forward_effect: Option<char>,
    set: Vec<char>,
    /// Would a correct engine score this marker at all?
    scored: bool,
}

fn facts(marker: &MarkerDefinition, snp_types: &HashMap<String, bool>) -> Facts {
    let set: Vec<char> = marker
        .expected_plus_alleles
        .as_ref()
        .map(|alleles| alleles.iter().filter_map(|a| a.chars().next()).collect())
        .unwrap_or_default();
    let effect: Option<char> = {
        let mut chars = marker.effect_allele.trim().chars();
        match (chars.next(), chars.next()) {
            (Some(c), None) if "ACGT".contains(c.to_ascii_uppercase()) => Some(c.to_ascii_uppercase()),
            _ => None,
        }
    };
    let forward_effect = effect.and_then(|letter| {
        if set.contains(&letter) {
            Some(letter)
        } else if set.contains(&comp(letter)) {
            Some(comp(letter))
        } else {
            None
        }
    });
    let variant_type = marker.variant_type.as_deref().map(str::trim).filter(|v| !v.is_empty()).unwrap_or("snp").to_ascii_lowercase();
    let snp_scored_type = snp_types.get(&variant_type).copied().unwrap_or(false);
    let palindromic_unsourced = marker
        .expected_plus_alleles
        .as_deref()
        .is_some_and(is_palindromic)
        && marker.effect_allele_strand_basis.as_deref().is_none_or(|b| b.trim().is_empty());
    Facts {
        forward_effect,
        scored: snp_scored_type && effect.is_some() && set.len() >= 2 && forward_effect.is_some() && !palindromic_unsourced,
        set,
    }
}

fn fresh_db() -> Connection {
    let conn = Connection::open_in_memory().unwrap();
    conn.execute(
        "CREATE TABLE samples (id INTEGER PRIMARY KEY, name TEXT NOT NULL, genetic_sex TEXT DEFAULT 'Unknown', imported_at DATETIME DEFAULT CURRENT_TIMESTAMP)",
        [],
    )
    .unwrap();
    conn.execute(
        "CREATE TABLE genotypes (sample_id INTEGER, rsid TEXT NOT NULL, chromosome TEXT NOT NULL, position_grch37 INTEGER NOT NULL, position_grch38 INTEGER, allele1 TEXT NOT NULL, allele2 TEXT NOT NULL, PRIMARY KEY (sample_id, rsid))",
        [],
    )
    .unwrap();
    conn.execute("INSERT INTO samples (id, name) VALUES (1, 'Fixture Sample')", []).unwrap();
    conn
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Scenario {
    HomOther,
    Het,
    HomEffect,
    Reversed,
    Invalid,
    Missing,
}

/// Genotype letters for a scenario, or None when no row is inserted (or the scenario does not apply).
fn genotype(scenario: Scenario, effect: char, set: &[char]) -> Option<(char, char)> {
    let other = *set.iter().find(|base| **base != effect)?;
    match scenario {
        Scenario::HomOther => Some((other, other)),
        Scenario::Het => Some((effect, other)),
        Scenario::HomEffect => Some((effect, effect)),
        // A reversed-strand call only differs from the forward call when the complement is outside the set.
        Scenario::Reversed => (!set.contains(&comp(effect))).then(|| (comp(effect), comp(effect))),
        Scenario::Invalid => {
            let bad = ['A', 'C', 'G', 'T']
                .into_iter()
                .find(|base| !set.contains(base) && !set.contains(&comp(*base)))?;
            Some((bad, bad))
        }
        Scenario::Missing => None,
    }
}

#[test]
fn every_shipped_marker_behaves_on_synthetic_genotypes() {
    let dir = pack_dir();
    let manifest: Manifest = serde_json::from_str(&std::fs::read_to_string(dir.join("manifest.json")).unwrap()).unwrap();
    let callability: Callability =
        serde_json::from_str(&std::fs::read_to_string(dir.join("callability_rules.json")).unwrap()).unwrap();
    let snp_types: HashMap<String, bool> = callability
        .variant_type_registry
        .into_iter()
        .map(|(name, entry)| (name, entry.scoring_policy == "snp_allele_count"))
        .collect();

    let mut sections = Vec::new();
    let mut all: Vec<(String, MarkerDefinition)> = Vec::new();
    for pack in &manifest.packs {
        let parsed: Pack = serde_json::from_str(&std::fs::read_to_string(dir.join(format!("{}.json", pack.id))).unwrap())
            .unwrap_or_else(|e| panic!("{} does not load with the engine's strict types: {e}", pack.id));
        for marker in &parsed.markers {
            all.push((pack.id.clone(), marker.clone()));
        }
        sections.push(SectionDefinition { name: pack.id.clone(), markers: parsed.markers });
    }
    assert!(all.len() > 1000, "expected the full catalogue, found {} markers", all.len());

    // One synthetic genotype per rsid, built from the first scored marker for it.
    let mut genotype_source: BTreeMap<String, (char, Vec<char>)> = BTreeMap::new();
    for (_, marker) in &all {
        let f = facts(marker, &snp_types);
        if let (true, Some(effect)) = (f.scored, f.forward_effect) {
            genotype_source.entry(marker.rsid.clone()).or_insert((effect, f.set));
        }
    }
    assert!(genotype_source.len() > 400, "too few scored rsIDs: {}", genotype_source.len());

    let template = ReportTemplate { title: "fixtures".into(), description: "synthetic".into(), sections };
    let mut failures: Vec<String> = Vec::new();
    let mut checked = 0usize;

    for scenario in [
        Scenario::HomOther,
        Scenario::Het,
        Scenario::HomEffect,
        Scenario::Reversed,
        Scenario::Invalid,
        Scenario::Missing,
    ] {
        let conn = fresh_db();
        let mut inserted: HashMap<String, (char, char)> = HashMap::new();
        for (rsid, (effect, set)) in &genotype_source {
            if let Some((a, b)) = genotype(scenario, *effect, set) {
                conn.execute(
                    "INSERT INTO genotypes (sample_id, rsid, chromosome, position_grch37, position_grch38, allele1, allele2) VALUES (1, ?, '1', 1, 1, ?, ?)",
                    rusqlite::params![rsid, a.to_string(), b.to_string()],
                )
                .unwrap();
                inserted.insert(rsid.clone(), (a, b));
            }
        }
        let report = generate_report(&conn, 1, &template).unwrap();

        let mut by_key: HashMap<(String, String, String), Vec<&crate::report::VariantCategoryLink>> = HashMap::new();
        for link in report.category_links.values() {
            by_key
                .entry((link.category_label.clone(), link.rsid.clone(), link.effect_allele.clone()))
                .or_default()
                .push(link);
        }

        for (pack, marker) in &all {
            let key = (pack.clone(), marker.rsid.clone(), marker.effect_allele.clone());
            let Some(links) = by_key.get(&key) else {
                failures.push(format!("{scenario:?} {pack}:{} produced no assertion", marker.rsid));
                continue;
            };
            let f = facts(marker, &snp_types);
            let call = inserted.get(&marker.rsid).copied();
            for link in links {
                checked += 1;
                let label = format!("{scenario:?} {pack}:{} (effect {})", marker.rsid, marker.effect_allele);
                match call {
                    None if !genotype_source.contains_key(&marker.rsid) || scenario == Scenario::Missing || !f.scored => {
                        // No call was inserted (or the marker is not scored): never invent a result.
                        if link.effect_count.is_some() && !f.scored {
                            failures.push(format!("{label}: an unscored marker was given an effect count"));
                        }
                        if scenario == Scenario::Missing && link.severity_class != "no_data" {
                            failures.push(format!("{label}: missing call should be no_data, got {}", link.severity_class));
                        }
                    }
                    None => {}
                    Some((a, b)) => {
                        if !f.scored {
                            if link.effect_count.is_some() || link.severity_class == "high_risk" {
                                failures.push(format!("{label}: unscored marker produced a result ({})", link.severity_class));
                            }
                            continue;
                        }
                        let effect = f.forward_effect.unwrap();
                        let in_set = f.set.contains(&a) && f.set.contains(&b);
                        match scenario {
                            Scenario::Reversed | Scenario::Invalid => {
                                if in_set {
                                    // This marker's own allele set contains the inserted letters (shared rsID): score normally.
                                    let expected = [a, b].iter().filter(|c| **c == effect).count() as u8;
                                    if link.effect_count != Some(expected) {
                                        failures.push(format!("{label}: expected {expected} copies, got {:?}", link.effect_count));
                                    }
                                } else if link.effect_count.is_some() {
                                    failures.push(format!("{label}: a call outside the allele set was scored ({:?})", link.effect_count));
                                }
                            }
                            _ => {
                                if in_set {
                                    let expected = [a, b].iter().filter(|c| **c == effect).count() as u8;
                                    if link.effect_count != Some(expected) {
                                        failures.push(format!("{label}: expected {expected} copies, got {:?}", link.effect_count));
                                    }
                                    if expected == 0 && link.severity_class != "benign" {
                                        failures.push(format!("{label}: zero copies should be benign, got {}", link.severity_class));
                                    }
                                    if expected > 0 && matches!(link.severity_class.as_str(), "benign" | "no_data" | "not_evaluated") {
                                        failures.push(format!("{label}: {expected} copies lost its result ({})", link.severity_class));
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    assert!(checked > 5000, "the fixture sweep checked too few assertions: {checked}");
    assert!(
        failures.is_empty(),
        "{} fixture failures (first 25):\n{}",
        failures.len(),
        failures.iter().take(25).cloned().collect::<Vec<_>>().join("\n")
    );
}
