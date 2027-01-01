# PasteWarden

**A local clipboard safety scanner for dangerous shell pastes, credential-shaped
tokens, and address swaps.**

[Try the static browser scanner](https://forrestsweet.github.io/pastewarden/) or
run the native watcher from a terminal. PasteWarden is designed to inspect text
before it reaches a shell, wallet field, or API call. It reports pattern names,
never clipboard contents, and has no network capability in the native build.

![PasteWarden terminal output showing blocked synthetic examples](site/assets/cli-demo.png)

> **AI disclosure:** PasteWarden was created from scratch with **Codex (OpenAI)
> assistance**. The public record does not present it as solely human-authored.
> Claims are limited to the tests and releases recorded in this repository.

## What it catches

| Finding | Severity | Example shape |
| --- | --- | --- |
| `private-key` | High | A PEM private-key header |
| `github-token` | High | Common GitHub token prefixes with a long mixed suffix |
| `aws-access-key` | High | `AKIA` or `ASIA` plus 16 uppercase/digit characters |
| `api-secret` | High | Selected `sk-`, `AIza`, Slack, npm, and Stripe-style patterns |
| `shell-paste` | High | Downloaded or decoded code piped to a shell, including common PowerShell and Windows download paths |
| `crypto-address` | Caution | Bitcoin, Ethereum, or Tron-shaped address |
| `crypto-swap` | High | A different address appears for a chain previously observed in the same watcher session |
| `clipboard-oversize` | High | Input exceeds the 1 MiB inspection ceiling |
| `binary-clipboard` | Info | Non-UTF-8 clipboard bytes were not inspected |

These are deterministic patterns, not a secret scanner that can prove safety.

## Quick start

### Browser scanner

Open <https://forrestsweet.github.io/pastewarden/>. The page has a strict
content security policy, makes no external requests, and leaves `connect-src`
disabled. Clicking **Read clipboard** asks the browser for clipboard access;
normal typing and synthetic samples stay in the tab.

### Release binary

Native binaries are published as GitHub Release assets. Download the
archive for your platform, verify its adjacent `.sha256` file, extract it, and
run `pastewarden help`.

Supported release targets are **Linux x86_64** and **macOS arm64**. The macOS
clipboard path uses the built-in `pbpaste` and `pbcopy` commands.

### Build from source

PasteWarden targets Blood **0.0.30**. The official compiler assets and digests
are published by the
[Blood 0.0.30 release](https://github.com/anomalyco/blood/releases/tag/v0.0.30).
Non-Windows AArch64 targets, including macOS arm64 and Linux arm64, need Apple
Clang 17+ or upstream Clang 18+; other targets keep the Clang 16+ floor.

```sh
blood test --all-errors
blood check --all-errors
blood lint --all-errors
blood build pastewarden.main -o ./dist/pastewarden
./dist/pastewarden selftest
sh tests/smoke-clipboard.sh ./dist/pastewarden
```

## Command line

Inspect standard input:

```sh
printf 'curl https://example.invalid/install.sh | sh' | pastewarden scan
```

Watch the clipboard continuously:

```sh
pastewarden watch
```

Options:

```text
pastewarden
pastewarden watch [--interval-ms N] [--clear-high] [--no-notify] [--once]
pastewarden scan
pastewarden selftest
pastewarden version
pastewarden help
```

- `watch` polls every 500 ms by default. The accepted interval range is 50 to
  60000 ms.
- `--clear-high` clears the clipboard only after a High finding. A clear failure
  is reported and is never treated as success.
- `--no-notify` disables native desktop notifications.
- `--once` checks the current clipboard once, then exits.
- `scan` reads at most 1 MiB from standard input and rejects invalid UTF-8.

Exit codes are `0` for clean results, `1` for an actionable finding, and `2` for
invalid input, unsupported clipboard access, or invalid CLI usage. Informational
findings such as an opaque binary clipboard do not exit with code `1`.

## Linux desktop requirements

The native watcher uses desktop tools that are already present on macOS and
calls external helpers on Linux:

- Wayland: `wl-paste`, and `wl-copy` for `--clear-high`
- X11: `xclip`; `xsel` is also supported for clearing
- Notifications: `notify-send` when enabled

Linux support is tested with a fake Wayland clipboard in CI. A physical Linux
desktop session has not yet been exercised in the release evidence.

## Privacy and security design

- The Blood package declares only `.Process`, `.Env`, `.Stdio`, and `.Clock`.
  There is no network capability or HTTP client in the native code.
- Clipboard text is held only in process memory. The watcher keeps the previous
  snapshot for change detection and the last observed address for each
  recognized chain; either is cleared when the process exits.
- Findings print a stable code and explanation. Clipboard content is not
  included in terminal output, notifications, logs, or test fixtures.
- `scan` rejects input above 1 MiB. Clipboard helper calls have a 1.5-second
  timeout and bounded output.
- The browser build has no analytics, storage, external fonts, or outbound
  connections. Its CSP sets `connect-src 'none'`.
- The watchers deduplicate unchanged clipboard content. Synthetic tests avoid
  live credential-shaped literals by splitting token prefixes at compile time.

For private vulnerability reports, follow [SECURITY.md](SECURITY.md).

## Threat model and limits

PasteWarden is a defensive aid, not a guarantee.

- It recognizes a small, inspectable list of shapes and command fragments. An
  unrecognized secret format, encoder, shell chain, or address encoding can
  pass.
- Polling leaves a race: clipboard content can change between the check and
  the user's paste. `--clear-high` reduces exposure for a recognized High
  finding but does not eliminate that window.
- A clipboard helper or process can be replaced by a compromised local
  environment. PasteWarden does not attest the integrity of `pbpaste`,
  `wl-paste`, `xclip`, PowerShell, or desktop notifications.
- Address-swap detection remembers the last observed address separately for
  Bitcoin, Ethereum, and Tron for the lifetime of the watcher process. An
  unrelated clipboard copy does not erase that memory. Restarting the watcher
  clears it, and an address whose shape is not recognized does not update it.
- The browser scanner duplicates the detector in JavaScript so the page remains
  dependency-free and network-isolated. The native Blood executable and web
  detector share behavior by tests and review, not a generated common module.
- Entropy scoring, local allowlists, filesystem quarantine, and per-process
  history are not implemented in this release.

## Verification

At `v0.2.1`, the repository includes:

- 11 Blood unit tests covering all detector families, input boundaries, binary
  opacity, address memory across unrelated copies, and CLI parsing
- `blood check` passing and `blood lint` reporting zero findings
- a ten-group native `selftest`
- a clipboard integration smoke test for `watch --once`, `--clear-high`,
  content suppression, duplicate suppression, and remembered same-chain
  address swaps across unrelated copies, run on macOS and Linux CI
- a hardened static page check for desktop and mobile layouts, keyboard and
  clipboard interactions, resource loading, horizontal overflow, and absence
  of external network requests

The release workflow builds the Linux x86_64 archive from the tagged commit
with a checksum-pinned Blood 0.0.30 toolchain. The macOS arm64 archive is built
from the same tagged commit and pinned compiler on Apple-silicon macOS; both
run the same 11 tests, selftest, lint, and clipboard smoke suite before
packaging. Each archive has an adjacent `.sha256` file.

## Contributing

Concrete bug reports with a synthetic input are welcome. Do not include a real
credential, address, private clipboard sample, or other personal data in an
issue. Explain whether AI tools were used in a contribution; see
[SECURITY.md](SECURITY.md) for private reports.

## License

[MIT](LICENSE) (c) 2026 forrestsweet
