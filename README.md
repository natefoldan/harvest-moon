# Harvest Moon (SNES) — Browser Edition

Self-hosted WebAssembly SNES runner and modding foundation for **Harvest Moon (USA)**.

- **Zero copyrighted files in repo/deployments:** ROMs (`*.bin`, `*.sfc`, `*.smc`) and local AWS credentials (`aws/config.local.json`) are excluded by `.gitignore` and kept outside `site/`.
- **Bring-Your-Own-ROM + `IndexedDB` cache:** Players drop their US ROM once (`MD5: c9bf36a816b6d54aed79d43a6c45111a`, 512-byte `.smc` headers stripped automatically); subsequent visits launch straight from browser `IndexedDB`.
- **Self-hosted core:** `site/vendor/` bundles `nostalgist.js` (`v0.23.0`) and `snes9x_libretro.{js,wasm}` (`v1.22.2`) so your domain has zero third-party CDN dependencies.
- **Modding plumbing included:**
  - `site/memory-map.js` — Verified US ROM WRAM offsets (`$7E:0000–$7F:FFFF`) and live `HEAPU8` memory bridge.
  - `site/storage.js` — `IndexedDB` ROM cache and instant WebAssembly save-state persistence.

## AWS Deployment (Private S3 + CloudFront)

1. **Authenticate AWS CLI (one time):**
   ```powershell
   aws login
   # or with IAM access keys: aws configure
   ```

2. **First-time Provision & Deploy (defaults to Private Basic Auth mode):**
   ```powershell
   .\aws\setup-aws.ps1
   ```
   Optional flags: `-AuthUser "farmer" -AuthPassword "your-password" -Region "us-east-1" -AccessMode "private"`

3. **Push Updates (~3 seconds):**
   ```powershell
   .\aws\deploy.ps1
   ```

4. **Switch Between Private Beta and Public Launch:**
   ```powershell
   .\aws\set-access.ps1 -Mode public
   .\aws\set-access.ps1 -Mode private
   ```
