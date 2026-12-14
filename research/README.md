# Research evidence registry

A small, tracked record of externally sourced facts, so a claim is checked once, from the
source, and every agent can see how it was checked. It is not part of the app and has no
runtime or dependency impact: the checker is stdlib Python and never touches the network.

```text
research/
  README.md                         this file
  BENCHMARK_2026-12-13.md           how sources were retrieved, and what failed
  evidence/
    sources.jsonl                   document identity, DOI/PMID, redistribution terms
    claims.jsonl                    one extracted fact each, with locator and verification
    retrievals.jsonl                fetch receipts: method, status, SHA-256, content check
    history.jsonl                   append-only log of verification events per claim
    models.jsonl                    registered quantitative and combination models (Tier 4 gate)
  artifacts/                        retrieved files (git-ignored, never committed)
```

## Verification levels

| `verification` | Meaning |
| --- | --- |
| `local` | Read from the source (or a retained artifact) by this project on `verified_on`. |
| `external` | Reported by another model or person from a copy we could not open. Not evidence yet. |
| `unverified` | Asserted somewhere; the source we read does not support it. |
| `contradicted` | The source says otherwise. |

`local` still means "read by an agent", not "peer reviewed". Keep `locator` precise (table,
section, page) so a person can re-check it.

## Source terms: three separate questions

| Field in `sources[].terms` | Question | Values |
| --- | --- | --- |
| `local_research` | May the file be kept for private, internal verification? | `yes` / `no` / `unknown` (absent = unknown, not a prohibition) |
| `external_ai_review` | May it be uploaded to a third-party AI service for review? | `yes` / `no` / `unknown` (`unknown` means "not permitted until checked") |
| `redistributable` | May it be published or shipped? | `yes` / `no` / `unknown` |

`external_ai_note` records the reason. Open-licence (CC BY) papers are `yes`/`yes`/`yes`;
subscription papers and vendor pages are private only.

## Claims, retrievals and history

- A claim lists `retrieval_ids` (receipts of the fetches it was read from). If a receipt belongs
  to another source (for example a coordinate cross-check) also list it in
  `cross_source_retrieval_ids`.
- `history.jsonl` is append-only: one row per event (`recorded`, `verified`, `corrected`,
  `downgraded`, `independent_review`, `superseded`) with `claim`, `date`, `actor`,
  `verification_after` and a `note`. Every claim must have history and the last
  `verification_after` must equal the claim's current `verification`. `check` also compares
  the file with its committed copy and fails if earlier rows were edited or removed.
- Original coordinates and normalized ones stay separate: store the printed build and position
  as the paper gave it, and a normalized GRCh37/GRCh38 value as a different field.

## Models (Tier 4 gate)

`models.jsonl` records quantitative and combination models (decision D1, 2026-12-14). A model
cites registry claims for everything it asserts: `evidence_claims`, `licence_claim` and one
`ancestry_applicability` entry per ancestry (`evaluated`, `evaluated_weak`, `not_evaluated`,
`not_applicable`, each with the claim it rests on). `prs_registry_module` must name a module in
`src/lib/marker-packs/prs_registry.json`.

- `candidate` models may have gaps (`harmonisation` and `calibration` may read
  "not yet specified"); list them in `open_gaps`.
- `approved` requires every cited claim verified `local`; a licence claim whose `values` record
  `licence_permits_local_use: true`; at least one ancestry `evaluated` (every evaluated entry
  citing its claim); `harmonisation` and `calibration` as `{summary, claim}`; and an empty
  `open_gaps`. A polygenic score also needs `genome_build`, `inputs`, `array_coverage` as
  `{summary, claim}`, `augments` (the clinical model it sits beside) and `weights.sha256`.
- `weights.bundled` may be true only for an approved model whose licence claim records
  `licence_permits_redistribution: true`, with a weights hash. Weights files themselves are
  never committed.
- Current entries: `M-CAD-PGS000011` (pilot lead) and `M-CAD-PGS000018` (alternate), both
  `candidate`.

`pnpm run audit:eligibility` joins pack assertions to claims by rsID (an overlap, not a
per-assertion citation; no pack field is added) and flags a marker whose rsID appears in a claim
that is not `local`.

## Commands

```bash
python3 scripts/research_evidence.py check
```

```bash
python3 scripts/research_evidence.py bundle research/evidence_bundle_private.zip --mode private
```

```bash
python3 scripts/research_evidence.py bundle research/evidence_bundle.zip --mode public
```

`check` validates required fields, vocabularies, ids and references, rsID format, hash receipts
for retained artifacts, claim-to-retrieval links, history consistency, and rejects
genotype/sample keys. `bundle` writes `manifest.json` (mode, an artifact index with source,
URL, retrieval date, SHA-256 and the three term answers, and every withheld retrieval with its
reason), `SHA256SUMS`, the four JSONL files and the artifacts allowed for the mode.

- **private** keeps every retained artifact unless its source says `local_research: "no"`.
  The destination must be git-ignored (the command refuses otherwise). Never include it in an
  app build, a release asset or a commit.
- **public** keeps only artifacts whose source has `redistributable: "yes"`.

Tests: `python3 -m unittest scripts.test_research_evidence`.

## Adding a claim

1. Retrieve the source politely (see `AGENTS.md`, "Research evidence registry"). Stop at any
   challenge, login or paywall.
2. Confirm the retrieved bytes contain the passage, then store them under
   `research/artifacts/<sha256>.bin` and add a `retrievals.jsonl` receipt.
3. Add or reuse the `sources.jsonl` entry; set `terms.redistributable` conservatively
   (`unknown` unless the licence is explicit).
4. Add the claim with `locator`, `verified_on`, `verifier` and the matching `verification`.
5. Run `check`. Marker promotion still follows the gates in `AGENTS.md`; a claim here is
   evidence for a gate, not a promotion.
