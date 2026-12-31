# Security policy

## Reporting

Do not open a public issue for a vulnerability that could expose clipboard
contents, execute unintended commands, or bypass a High finding.

Use this repository's
[private security advisory form](https://github.com/forrestsweet/pastewarden/security/advisories/new).
Include the affected version, platform, a minimal synthetic reproduction, and
the expected versus observed behavior. **Never include a real token, private
key, wallet seed, personal address, or private clipboard content.**

Reports are handled on a best-effort basis. This is a small project and does not
promise a fixed response window.

## Scope

In scope:

- Clipboard content echoed in terminal output, notifications, or persisted state
- A native network path or undeclared capability
- A browser page behavior that sends text or telemetry off-origin
- A detector-clear failure reported as success
- A reproducible crash or resource-bound bypass in `scan`, `watch`, `selftest`,
  or the static browser scanner

Out of scope:

- Unrecognized patterns passing the detector
- The polling race between inspection and the user's paste
- A compromised operating system, shell, browser extension, or clipboard helper
- Social engineering against the user

## Disclosure practice

The project was created with Codex (OpenAI) assistance. Vulnerability triage,
fixes, verification notes, and releases should preserve that disclosure where
material. Any published fix will state its actual verification boundary.
