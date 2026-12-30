// ./src-tauri/tests/dna_import_timing.rs
//! Manual timing of the array-DNA import on a generated file; no real genotype data.
//!
//! `cargo test --release bench_dna_import_timing -- --ignored --nocapture`
//!
//! Uses only public library calls, so the same file also runs on older revisions for a
//! before/after comparison. Each stage is timed once: how often the app parses a file is
//! up to the import commands, not to this test.

// Small row indexes into a four-letter table.
#![allow(clippy::cast_possible_truncation)]

use std::fs;
use std::io::{BufWriter, Write};
use std::path::Path;
use std::time::Instant;
use tauri_app_lib::{db, liftover, parser};

const ROWS: u64 = 700_000;
const CHROMOSOMES: [&str; 23] = [
    "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17",
    "18", "19", "20", "21", "22", "X",
];

/// An `AncestryDNA`-layout file in chromosome and position order with scattered marker ids.
fn write_dna_file(path: &Path) {
    let mut file = BufWriter::new(fs::File::create(path).expect("create synthetic file"));
    writeln!(file, "#AncestryDNA raw data download\n# build 37; forward strand").expect("write header");
    writeln!(file, "rsid\tchromosome\tposition\tallele1\tallele2").expect("write columns");
    let per_chromosome = ROWS.div_ceil(CHROMOSOMES.len() as u64);
    let alleles = ["A", "C", "G", "T"];
    let chromosomes = CHROMOSOMES
        .iter()
        .flat_map(|chromosome| (0..per_chromosome).map(move |step| (chromosome, step)));
    for (row, (chromosome, step)) in (0..ROWS).zip(chromosomes) {
        // The step is coprime with the modulus, so ids are unique and out of order.
        let marker = 1 + (row * 48_271) % 10_000_019;
        let first = alleles[(row % 4) as usize];
        let second = alleles[(row % 3) as usize];
        writeln!(
            file,
            "rs{marker}\t{chromosome}\t{}\t{first}\t{second}",
            10_000 + step * 4_000
        )
        .expect("write row");
    }
    file.flush().expect("flush synthetic file");
}

/// One gap-free chain per chromosome, shifting every position by 1,000.
fn write_chain_file(path: &Path) {
    let mut file = fs::File::create(path).expect("create chain");
    for chromosome in CHROMOSOMES {
        writeln!(
            file,
            "chain 1 chr{chromosome} 400000000 + 0 300000000 chr{chromosome} 400000000 + 1000 300001000 1\n300000000\n"
        )
        .expect("write chain");
    }
}

fn registry() -> rusqlite::Connection {
    let conn = rusqlite::Connection::open_in_memory().expect("open registry");
    conn.execute(
        "CREATE TABLE samples (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            genetic_sex TEXT DEFAULT 'Unknown',
            imported_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )",
        [],
    )
    .expect("create registry schema");
    conn
}

#[test]
#[ignore = "manual timing: cargo test --release bench_dna_import_timing -- --ignored --nocapture"]
fn bench_dna_import_timing_700k() {
    let data_dir = std::env::temp_dir().join(format!(
        "genomics_caddy_import_timing_{}",
        std::process::id()
    ));
    let _ = fs::remove_dir_all(&data_dir);
    fs::create_dir_all(&data_dir).expect("create temp data directory");
    let source = data_dir.join("synthetic_array.txt");
    let chain = data_dir.join("synthetic.chain");
    write_dna_file(&source);
    write_chain_file(&chain);
    let engine = liftover::LiftoverEngine::new(&chain).expect("load synthetic chain");

    let started = Instant::now();
    let parsed = parser::parse_dna_file_with_metadata(&source, |_| {}).expect("parse");
    let parse = started.elapsed();
    assert_eq!(parsed.records.len() as u64, ROWS);
    assert_eq!(parsed.diagnostics.malformed_rows, 0);
    println!("BENCH parse: {:.2}s", parse.as_secs_f64());

    let provenance = parser::ImportProvenance::new(
        "import-timing".to_string(),
        "synthetic_array.txt".to_string(),
        "synthetic".to_string(),
        parsed.diagnostics.clone(),
    );
    let mut conn = registry();
    let started = Instant::now();
    let sample_id = db::import_genome_with_sequence_variants(
        &mut conn,
        &data_dir,
        "Timing",
        &parsed.records,
        &parsed.sequence_variants,
        &parsed.structural_variants,
        Some(&engine),
        None,
        Some(provenance),
        |_, _| {},
    )
    .expect("import");
    let store = started.elapsed();
    println!("BENCH store genotypes: {:.2}s", store.as_secs_f64());

    let started = Instant::now();
    let placements =
        db::build_imported_sample_index(&data_dir, sample_id, &|_, _| {}).expect("build index");
    let index = started.elapsed();
    assert_eq!(placements, ROWS);
    println!("BENCH variant index: {:.2}s", index.as_secs_f64());
    println!(
        "BENCH full import (one parse + store + index): {:.2}s",
        (parse + store + index).as_secs_f64()
    );

    let _ = fs::remove_dir_all(&data_dir);
}
