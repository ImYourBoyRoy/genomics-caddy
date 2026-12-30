<p align="center">
  <img src="src-tauri/icons/128x128.png" width="96" height="96" alt="Genomics Caddy">
</p>

<h1 align="center">Genomics Caddy</h1>

<p align="center">
  <strong>Explore your raw DNA file on your own computer.</strong><br>
  Traits, health context and medicine response, in plain language. Nothing is uploaded to us.
</p>

<p align="center">
  <a href="https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest"><img src="https://img.shields.io/github/v/release/ImYourBoyRoy/genomics-caddy?color=2563eb" alt="Latest release"></a>
  <a href="https://github.com/ImYourBoyRoy/genomics-caddy/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/ImYourBoyRoy/genomics-caddy/ci.yml?branch=master&label=CI" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-15803D" alt="PolyForm Noncommercial license"></a>
</p>

<p align="center">
  <a href="https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest"><strong>Download</strong></a>
  · <a href="docs/usage/README.md">Guide</a>
  · <a href="docs/features.md">Features</a>
  · <a href="https://github.com/ImYourBoyRoy/genomics-caddy/issues">Issues</a>
</p>

> **For research and education. Not a diagnosis or treatment tool.** Confirm
> anything important with a clinical test and your doctor.

<p align="center">
  <img src="docs/images/readme-report-simple.webp" alt="Report overview: the top results in plain language" width="880">
</p>

| Health & medicines | Databases |
| :---: | :---: |
| <img src="docs/images/readme-health.webp" alt="Health and medicines view" width="430"> | <img src="docs/images/readme-databases.webp" alt="Databases page with all nine ready" width="430"> |

<p align="center"><sub>Screenshots use a synthetic example genome, not a real person's.</sub></p>

## Install

Take one file from the [latest release](https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest).
No git, Node or Rust needed.

| System | File | Notes |
| :--- | :--- | :--- |
| Windows | `*_x64-setup.exe` | Installer. If SmartScreen warns: *More info* → *Run anyway*. Needs WebView2. |
| Windows (portable) | [`GenomicsCaddy-portable-windows.zip`](https://github.com/ImYourBoyRoy/genomics-caddy/releases/latest/download/GenomicsCaddy-portable-windows.zip) | Unzip and run `DNA-Tools.exe`. |
| Linux | `*_amd64.AppImage` | `chmod +x`, then run. For `.deb` / `.rpm`, [build your own](compile_instructions.md). |
| macOS | `*_universal.dmg` | Drag the app to Applications. Not Apple-notarized: if macOS blocks it, allow it under **System Settings → Privacy & Security → Open Anyway**. |

## Get started

1. **Install the coordinate map** when the app asks.
2. **Download the research databases.** There are nine; allow about 14 GB of free
   disk space. You choose when they download and update.
3. **Add your DNA file.** Raw exports from AncestryDNA, 23andMe, MyHeritage,
   FamilyTreeDNA or Living DNA (`.txt`, `.csv`, `.tsv`, `.zip`), or an exome or
   genome VCF.

Consumer arrays miss most rare variants. See
[Choosing a DNA test](docs/choosing-a-test.md).

## What you get

- **A short version first:** your top results ranked, with where to start.
- **Health, medicines, food and movement**, each finding with its evidence level.
- **ClinVar matches and a rare-syndrome gene screen.** "None found" is never an
  all-clear.
- **Discovery, chromosome map and raw browser** for digging further.
- **Exports** for yourself, a clinician or an AI.
- **Optional** [local Ollama or ChatGPT chat](docs/ai-chat/README.md) and an
  [MCP server](docs/mcp/README.md) for agents.

## Privacy

- Import, reports and database indexing run on your computer.
- The app goes online to download public databases and check for updates. For
  sequencing files it also asks gnomAD about your ClinVar-matched variants
  (position and alleles only); you can turn that off.
- If you connect an AI or research service, selected findings or raw genotype
  calls may be sent to it. AI and clinician exports include raw calls.
- Your library is **not encrypted**. Use full-disk encryption, and never commit
  DNA files to GitHub.

[Where your data is stored](docs/usage/README.md#where-data-lives)

## Docs

| | |
| :--- | :--- |
| [Usage guide](docs/usage/README.md) | Import, reports, databases, exports |
| [Features](docs/features.md) | How findings are stated, and their limits |
| [Choosing a DNA test](docs/choosing-a-test.md) | What each kind of test can find |
| [AI chat](docs/ai-chat/README.md) · [MCP](docs/mcp/README.md) | Connect a model or agent |
| [Build](docs/build/README.md) · [Development](docs/development/README.md) · [Architecture](ARCHITECTURE.md) | Work on the code |
| [Changelog](CHANGELOG.md) · [Citation](CITATION.cff) | |

## License

Free for **noncommercial** use and sharing. Companies may not use it
commercially. See [LICENSE](LICENSE)
([PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)).

---

Created by **Roy Dawson IV** · <Roy.Dawson.IV@gmail.com> · [Personal site](https://imyourboyroy.com) · [GitHub](https://github.com/imyourboyroy) · [PyPI](https://pypi.org/user/ImYourBoyRoy/) · [Support via Venmo](https://venmo.com/itsyourboyroy)
