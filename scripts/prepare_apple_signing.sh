#!/usr/bin/env bash
# ./scripts/prepare_apple_signing.sh
# Purpose: On a macOS release runner, load the Developer ID certificate into a
#          temporary keychain and export what Tauri and the DMG script need to
#          sign and notarize.
# How to run: from release.yml only. With no Apple secrets set it does nothing
#             and the build stays unsigned; with only some set it fails.
# Inputs: APPLE_CERTIFICATE (base64 .p12), APPLE_CERTIFICATE_PASSWORD,
#         APPLE_API_KEY_P8 (.p8 text), APPLE_API_KEY (key id), APPLE_API_ISSUER,
#         APPLE_SIGNING_IDENTITY_NAME, RUNNER_TEMP, GITHUB_ENV.
# Outputs: appends APPLE_SIGNING_IDENTITY, APPLE_API_KEY, APPLE_API_ISSUER and
#          APPLE_API_KEY_PATH to GITHUB_ENV. Never prints a secret.

set -euo pipefail

names=(APPLE_CERTIFICATE APPLE_CERTIFICATE_PASSWORD APPLE_API_KEY_P8 APPLE_API_KEY APPLE_API_ISSUER)
present=0
for name in "${names[@]}"; do
  [[ -n "${!name:-}" ]] && present=$((present + 1))
done
if [[ "$present" -eq 0 ]]; then
  echo "::warning::No Apple signing secrets: this macOS build is unsigned and not notarized."
  exit 0
fi
if [[ "$present" -ne "${#names[@]}" ]]; then
  echo "Apple signing secrets are incomplete; set all of: ${names[*]}" >&2
  exit 1
fi

keychain="$RUNNER_TEMP/signing.keychain-db"
keychain_password="$(openssl rand -hex 24)"
certificate="$RUNNER_TEMP/developer_id.p12"
api_key_path="$RUNNER_TEMP/AuthKey_${APPLE_API_KEY}.p8"

umask 077
printf '%s' "$APPLE_CERTIFICATE" | base64 --decode > "$certificate"
printf '%s\n' "$APPLE_API_KEY_P8" > "$api_key_path"

security create-keychain -p "$keychain_password" "$keychain"
security set-keychain-settings -lut 21600 "$keychain"
security unlock-keychain -p "$keychain_password" "$keychain"
security import "$certificate" -k "$keychain" -P "$APPLE_CERTIFICATE_PASSWORD" -T /usr/bin/codesign
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$keychain_password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" $(security list-keychains -d user | tr -d '"')
rm -f "$certificate"

security find-identity -v -p codesigning "$keychain" | grep -qF "$APPLE_SIGNING_IDENTITY_NAME" || {
  echo "The certificate is not a valid '$APPLE_SIGNING_IDENTITY_NAME' identity." >&2
  exit 1
}

{
  echo "APPLE_SIGNING_IDENTITY=$APPLE_SIGNING_IDENTITY_NAME"
  echo "APPLE_API_KEY=$APPLE_API_KEY"
  echo "APPLE_API_ISSUER=$APPLE_API_ISSUER"
  echo "APPLE_API_KEY_PATH=$api_key_path"
} >> "$GITHUB_ENV"
echo "macOS signing ready: $APPLE_SIGNING_IDENTITY_NAME"
