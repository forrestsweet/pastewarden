# PasteWarden v0.2.1

Maintenance release: PasteWarden is rebuilt and re-verified on Blood 0.0.30,
released upstream on 2027-01-01. No detector behavior or CLI surface changed.

## Included

- Fresh Linux x86_64 and macOS arm64 archives built from this tag with
  Blood 0.0.30
- Checksum-pinned Blood 0.0.30 toolchain in the Verify, Release, and Pages
  workflows
- Native `scan`, `watch`, `selftest`, `version`, and `help` commands
- High-risk checks for private-key headers, GitHub and AWS token shapes,
  selected API secrets, downloaded shell pipelines, and same-chain crypto
  address swaps
- Cautious detection for Bitcoin, Ethereum, and Tron-shaped addresses
- 1 MiB inspection ceiling, bounded helper calls, duplicate suppression, and
  opt-in `--clear-high`
- Dependency-free static browser scanner with strict CSP and no outbound path
- Native per-chain address memory across unrelated clipboard copies

## Verification

The Linux x86_64 archive is built from this tag by Release CI with
checksum-pinned Blood 0.0.30. Release CI runs 11 Blood unit tests,
`blood check`, `blood lint`, the ten-group selftest, and the clipboard
integration smoke suite before packaging. The macOS arm64 archive was built on
Apple-silicon macOS with the same Blood 0.0.30 release and local test suite.

## Boundary

PasteWarden is a pattern detector, not a guarantee. Unknown patterns and the
race between clipboard inspection and paste remain possible. Address memory is
held only for the lifetime of the watcher process and is not persisted.
Linux real-desktop behavior is not claimed; CI exercises the Wayland path
through a fake clipboard helper.

**AI disclosure:** Created from scratch with Codex (OpenAI) assistance. The
repository does not present this work as solely human-authored.
