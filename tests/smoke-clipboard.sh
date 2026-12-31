#!/bin/sh
set -eu

bin=${1:?"usage: smoke-clipboard.sh PATH_TO_PASTEWARDEN"}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/pastewarden-smoke.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
mkdir -p "$tmp/bin"

case "$(uname -s)" in
  Darwin)
    cat >"$tmp/bin/pbpaste" <<'EOF'
#!/bin/sh
cat "$PASTEWARDEN_TEST_CLIPBOARD"
EOF
    cat >"$tmp/bin/pbcopy" <<'EOF'
#!/bin/sh
: >"$PASTEWARDEN_TEST_CLIPBOARD"
EOF
    chmod +x "$tmp/bin/pbpaste" "$tmp/bin/pbcopy"
    ;;
  Linux)
    export WAYLAND_DISPLAY=pastewarden-smoke
    cat >"$tmp/bin/wl-paste" <<'EOF'
#!/bin/sh
cat "$PASTEWARDEN_TEST_CLIPBOARD"
EOF
    cat >"$tmp/bin/wl-copy" <<'EOF'
#!/bin/sh
: >"$PASTEWARDEN_TEST_CLIPBOARD"
EOF
    chmod +x "$tmp/bin/wl-paste" "$tmp/bin/wl-copy"
    ;;
  *)
    printf 'smoke: clipboard integration is unsupported on %s\n' "$(uname -s)" >&2
    exit 2
    ;;
esac

export PASTEWARDEN_TEST_CLIPBOARD="$tmp/clipboard.txt"
export PATH="$tmp/bin:$PATH"

printf 'synthetic %s%s\n' 'ghp_' '0123456789abcdefghijklmnopqrstuvwxyz' >"$PASTEWARDEN_TEST_CLIPBOARD"

set +e
"$bin" watch --once --no-notify >"$tmp/scan.out" 2>"$tmp/scan.err"
code=$?
set -e
[ "$code" -eq 1 ]
grep -q 'HIGH github-token' "$tmp/scan.err"
! grep -q 'ghp_' "$tmp/scan.out" "$tmp/scan.err"

set +e
"$bin" watch --once --clear-high --no-notify >"$tmp/clear.out" 2>"$tmp/clear.err"
code=$?
set -e
[ "$code" -eq 1 ]
grep -q 'Clipboard cleared' "$tmp/clear.err"
[ ! -s "$PASTEWARDEN_TEST_CLIPBOARD" ]

printf 'synthetic %s%s\n' 'ghp_' '0123456789abcdefghijklmnopqrstuvwxyz' >"$PASTEWARDEN_TEST_CLIPBOARD"
"$bin" watch --no-notify --interval-ms 50 >"$tmp/watch.out" 2>"$tmp/watch.err" &
watcher=$!
sleep 0.4
kill "$watcher" 2>/dev/null || true
wait "$watcher" 2>/dev/null || true
[ "$(grep -c 'github-token' "$tmp/watch.err")" -eq 1 ]

eth_a='0x1111111111111111111111111111111111111111'
eth_b='0x2222222222222222222222222222222222222222'
: >"$PASTEWARDEN_TEST_CLIPBOARD"
"$bin" watch --no-notify --interval-ms 50 >"$tmp/memory.out" 2>"$tmp/memory.err" &
watcher=$!
sleep 0.2
printf '%s\n' "$eth_a" >"$PASTEWARDEN_TEST_CLIPBOARD"
sleep 0.2
printf 'unrelated clipboard notes\n' >"$PASTEWARDEN_TEST_CLIPBOARD"
sleep 0.2
printf '%s\n' "$eth_b" >"$PASTEWARDEN_TEST_CLIPBOARD"
sleep 0.3
kill "$watcher" 2>/dev/null || true
wait "$watcher" 2>/dev/null || true
[ "$(grep -c 'crypto-address' "$tmp/memory.err")" -eq 2 ]
[ "$(grep -c 'crypto-swap' "$tmp/memory.err")" -eq 1 ]
! grep -q "$eth_a" "$tmp/memory.out" "$tmp/memory.err"
! grep -q "$eth_b" "$tmp/memory.out" "$tmp/memory.err"

printf 'smoke: clipboard integration passed\n'
