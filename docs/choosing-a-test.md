# Choosing a DNA test

Prices are approximate for December 2026, change often (holiday sales are common),
and were read from each seller's own page where it would load. Confirm before
buying.

| Source | Typical price | What you get | What it can and cannot find |
| --- | --- | --- | --- |
| AncestryDNA | about $99, often $25–$75 on sale | Array raw-data text file | Common variants only. Most rare-disease variants and all indels are not on the chip. |
| MyHeritage, FamilyTreeDNA, Living DNA | not verified (arrays usually run about $50–$100) | Array raw-data CSV or text file | Same limits as any array. Living DNA states it needs GRCh37 data. |
| 23andMe | not verified; availability of new kits unknown | Existing raw-data file | The company went bankrupt in 2025 and is run by a nonprofit (TTAM Research Institute). Raw-data download is reported as still available in account settings; download before you change or delete an account. |
| Whole-genome sequencing, 30x (Dante Labs, DNA Complete, Sequencing.com) | about $200–$500, often on sale | A VCF (plus BAM/CRAM/FASTQ) | The cheapest way to check rare variants and indels in this tool. Choose 30x or higher. |
| Low-pass sequencing (about 1x) | about $245 (DNA Complete Essential) | Raw genotype data | Too thin to trust for rare variants. |
| Clinical exome or gene panel | set by the lab and insurer | A lab VCF | The route when a specific syndrome is suspected. |

## What affects accuracy

- The app reads **VCF** (`.vcf`, `.vcf.gz`, `.vcf.bgz`; extract a VCF from a ZIP
  first). It cannot read raw reads (FASTQ, BAM) or **CRAM**, which some sellers
  supply instead (MyHeritage whole-genome kits supply a CRAM). A VCF comes from a
  variant caller.
- A variants-only VCF lists differences from the reference, so it cannot tell
  "reference" from "not sequenced". Reports therefore treat "none found" as
  meaningful only where the test covered the gene, and never as a clinical
  all-clear.
- Copy-number changes and repeat expansions (for example Fragile X) are not
  detected.
- Sequencing prices were read from the sellers' own pages on 2026-12-03 and are
  sale prices (Dante Labs from $199, DNA Complete Pro $595 for 30x,
  Sequencing.com about $399). Nebula Genomics now trades as DNA Complete. The
  Ancestry, 23andMe and FamilyTreeDNA pages blocked automated reads, so their
  prices and file layouts are unverified here. Confirm which tier includes the
  VCF download.
