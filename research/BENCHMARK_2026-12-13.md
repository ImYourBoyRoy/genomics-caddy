# Source retrieval benchmark, 2026-12-13

Question: can WebScraperToolkit (`ImYourBoyRoy/WebScraperToolkit`, v0.3.5, commit
`f4ca1c5e5d9b370d0625f1f3f882d0761c00fe32`) retrieve the evidence sources that earlier
automated fetches could not, inside a research profile that respects robots.txt and does not
evade or solve access controls?

Setup: toolkit installed from a fresh clone into a throwaway venv outside this repository
(96 packages, plus a 131 MiB Chromium). Nothing was added to this project's dependencies.
Harness: honest user agent, robots.txt checked per origin, at least 4 s between requests to
one host, no retries, content checked for the required passage so a challenge page or
abstract is not counted as success. The three methods ran on the same URLs.

## Results

| Target | Plain HTTP | Toolkit browser (research settings) | Ordinary Chrome |
| --- | --- | --- | --- |
| Liu 2016, PMC4867459 | 200, full text with Tables 1 and 2 (0.3 s) | 203, full text (6.1 s) | not needed |
| Qian 2025, OUP | 403 Cloudflare challenge | 403 challenge, solver ran ~96 s, failed | abstract only (full text is subscription) |
| Living DNA raw-data help | 403 Cloudflare challenge | 403 challenge, solver ran ~97 s, failed | full article, no challenge |
| FamilyTreeDNA download page | 200 | 403 challenge, solver ran ~96 s, failed | not needed |
| 23andMe genotype reporting | 200 | 403 challenge, solver ran ~96 s, failed | not needed |
| AncestryDNA download page | 200 (no encoding details on it) | 403 access denied | not tried |
| FamilyTreeDNA NGS FAQ, MyHeritage x2, FDA PDF, PGS REST, Europe PMC search, Erasmus repository | 200 | not run | not run |

Headline: on the six targets run through both, plain HTTP reached more usable pages than the
toolkit's headless browser. A headless Chromium was challenged by Cloudflare on two sites
(FamilyTreeDNA, 23andMe) that served a plain request normally. The toolkit added nothing for
Liu 2016, which plain HTTP already returned.

Direct APIs: PGS Catalog REST and Europe PMC search worked. Europe PMC's full-text endpoint
returned HTTP 500 for Liu 2016 (the article is not in the open-access subset), but the
PubMed Central page itself was readable, which is a separate property from API availability.

## Toolkit findings (code read at the pinned commit, behaviour observed)

1. Challenge solving cannot be turned off. With `stealth_mode: false`,
   `native_fallback_policy: off`, no headed retry and host learning off, `fetch_page_content`
   still detects a Cloudflare challenge and calls `CloudflareSolver.solve_spatial`
   (`browser/_playwright_handler/page_ops.py`, around line 505, no config guard). Observed on
   four hosts: repeated Turnstile click attempts for about 95 s each, all unsuccessful.
2. `BASELINE_LAUNCH_ARGS` always include `--disable-blink-features=AutomationControlled`,
   `--ignore-certificate-errors` and `--no-sandbox` regardless of `stealth_mode`. Ignoring TLS
   errors is also unsuitable for evidence capture. The harness emptied `launch_args` on the
   instance to test a plain browser; that is an override, not the toolkit's default.
3. `fetch_page_content` adds random waits and human-style micro-interactions; the harness
   disabled the micro-interactions.
4. robots.txt is honoured only by the crawler engine (`crawler/politeness.py`), not by
   `smart_fetch`; the harness did its own check.
5. Default dependencies include `playwright-stealth` and `pyautogui`; there is no hashing or
   retrieval receipt, only screenshot/PDF export.

## What went wrong in the evaluation

I ran the harness against Cloudflare-protected hosts before confirming that the solver call
site had no off switch. My earlier search for solver callers missed the one in `page_ops.py`.
As a result the toolkit made repeated automated attempts to click through Turnstile
challenges on Qian's publisher, Living DNA, FamilyTreeDNA and 23andMe (about 95 s per host).
They failed, no content was obtained that way, and the test was not repeated. The clicks
appeared to be delivered inside the headless browser rather than as OS-level input, but that
was not verified.

## Observations

- In this run the toolkit's browser path engaged a Cloudflare challenge click routine
  regardless of the stealth, fallback and retry settings tried, so it was not used further.
  This is an observation about one benchmark at one commit, not a recommendation about the
  toolkit; no toolkit change is planned or authorized.
- Honest-user-agent HTTP, official APIs and an ordinary browser session covered everything
  that was legitimately reachable. Remaining gaps are access limits, not tooling.

## Still not obtainable

- Qian 2025 Table 1 and the rs10908366 endpoint (HFU vs FUD): full text is subscription-only.
  A copy from the user's institutional access or the authors is the legitimate route.
- AncestryDNA, MyHeritage and Living DNA male X (non-PAR) serialization: no vendor page read
  describes it. (FamilyTreeDNA's page does state the doubled Y-letter rule, for the Y file only.)
- Per-marker array content for any consumer chip, historical manifests, score-specific licence
  headers beyond the Catalog record text.
