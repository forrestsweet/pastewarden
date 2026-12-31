# Changelog

## v0.2.0 - 2027-01-01

- Kept the last observed Bitcoin, Ethereum, and Tron-shaped address for each
  chain in native watcher process memory so an unrelated clipboard copy no
  longer clears the comparison point for a later same-chain swap.
- Matched the native watcher's cross-copy memory behavior with the browser
  scanner's per-chain address state.
- Added an address-memory regression test, a real watcher clipboard smoke
  scenario across an unrelated copy, and expanded the native selftest to 10
  groups.

Codex (OpenAI) assisted with identifying the inconsistency, implementation,
testing, and release preparation.

## v0.1.0 - 2026-12-31

- Added the native Blood clipboard watcher with bounded 1 MiB inspection, 50 to
  60000 ms polling, deduplication, optional High-finding clearing, and native
  notifications.
- Added deterministic findings for private-key headers, GitHub and AWS token
  shapes, selected API secrets, suspicious shell pipelines, crypto addresses,
  and same-chain address swaps.
- Added `scan`, `watch`, `selftest`, `version`, and `help` commands.
- Added a dependency-free static browser scanner with a strict CSP and no
  outbound connection path.
- Added detector tests, an eight-group selftest, clipboard integration smoke
  coverage, checksum-pinned Blood CI, Pages deployment, and release builds.

Created from scratch with Codex (OpenAI) assistance.
