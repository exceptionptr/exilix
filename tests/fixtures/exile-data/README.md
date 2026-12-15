# exile-data

`manifest.json` is the manifest `scripts/exile-data.ts` wrote for Exile UI
commit 9685d01 (2026-12-13). `manifest.minisig` signs it the way
`.github/workflows/exile-data.yml` does (`tauri signer sign`, then base64
decoded), but with a throwaway key made for this test, not the release key.
`throwaway-key.txt` is that key's public half; its private half was not kept.
Used by the signature test in `src-tauri/src/data.rs`.
