# ADR 0006: Releases and automatic updates

- Status: accepted
- Date: 2026-12-14
- Asked for by: the owner
- Replaces: ADR 0001 D1 (no self-update)

## Releases

- A tag `v<version>` that matches `package.json` starts
  `.github/workflows/release.yml`. It runs the checks, builds an AppImage, a
  `.deb`, an `.rpm` and an Arch package for x86_64 and puts them on a **draft** release. The
  owner tries the draft and publishes it.
- Linux only. The Windows, macOS and ARM builds from Qutm are gone: Waystone
  is made for Linux, and stash-ninja's screen capture works only there.
- Waystone's versions start at 0.1.0. The older `v0.9.x` tags are Qutm's.

## Updates

D1 removed the updater because it pointed at Qutm's releases and trusted
Qutm's key. With Waystone's own releases and key, that reason is gone.

- Tauri's updater plugin reads `latest.json` from the newest published
  GitHub release. A draft is not seen, so publishing is what ships an update.
- Waystone looks once at start and shows a short note when there is a new
  version. Installing is a button in Settings > general, so nothing changes
  during play on its own. A switch there turns the look off.
- The AppImage replaces itself. A `.deb` or `.rpm` asks for the admin
  password. The updater cannot install Arch packages: there the button opens
  the download page. A build from source or a distribution's package does not update
  itself.
- Every update is signed. The private key stays with the owner and in the
  repository's Actions secrets, never in the repository. If it is lost,
  installed copies cannot be updated any more, so it needs a backup.

`createUpdaterArtifacts` is set by the release workflow only, so anyone can
still build Waystone without the key. The workflow needs the Actions secrets
`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, and
the app needs a public repository, as it downloads without an account.
