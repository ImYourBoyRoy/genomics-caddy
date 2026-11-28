# Pack-update test fixtures

Synthetic, non-secret fixtures for `src-tauri/src/pack_update.rs` tests.

- `src/` is a tiny marker-pack set (one real-shaped marker).
- `bundle/` is `scripts/build_pack_bundle.mjs` output for it: `pack-bundle.json`, its
  `.sig` (signed with the throwaway key via `tauri signer sign`), and the pack files, built with `--app-version 99.0.0 --min-app-version 0.0.1 --sequence 5`.
- `test-public-key.pub` is the public half of a throwaway minisign key created only for these
  fixtures. Its private half was discarded, so the fixtures cannot be re-signed; regenerate the
  whole set with a new throwaway key if the bundle format changes. This is NOT the updater key.
