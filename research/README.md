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

## Commands

```bash
python3 scripts/research_evidence.py check
```

```bash
python3 scripts/research_evidence.py bundle research/evidence_bundle.zip
```

`check` validates required fields, vocabularies, ids and references, rsID format, hash
receipts for any retained artifact, and rejects genotype/sample keys. `bundle` writes
`manifest.json`, `SHA256SUMS`, the three JSONL files and only those artifacts whose source
has `terms.redistributable: "yes"`; the rest are listed as withheld.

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
