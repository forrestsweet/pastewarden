(() => {
  "use strict";

  const MAX_SCAN_BYTES = 1048576;
  const encoder = new TextEncoder();

  const input = document.querySelector("#scan-input");
  const byteCount = document.querySelector("#byte-count");
  const scanButton = document.querySelector("#scan-btn");
  const clearButton = document.querySelector("#clear-btn");
  const clipboardButton = document.querySelector("#clipboard-btn");
  const sampleSelect = document.querySelector("#sample-select");
  const statePill = document.querySelector("#state-pill");
  const stateLabel = document.querySelector("#state-label");
  const findingCount = document.querySelector("#finding-count");
  const findingList = document.querySelector("#finding-list");
  const verdict = document.querySelector("#verdict");
  const verdictIcon = document.querySelector("#verdict-icon");
  const verdictTitle = document.querySelector("#verdict-title");
  const verdictDetail = document.querySelector("#verdict-detail");

  const definitions = {
    PrivateKey: { severity: "high", code: "private-key", summary: "private key header found" },
    GitHubToken: { severity: "high", code: "github-token", summary: "GitHub credential-shaped token found" },
    AwsAccessKey: { severity: "high", code: "aws-access-key", summary: "AWS access-key ID pattern found" },
    ApiSecret: { severity: "high", code: "api-secret", summary: "API credential pattern found" },
    ShellPaste: { severity: "high", code: "shell-paste", summary: "downloaded or decoded code is piped to an interpreter" },
    CryptoAddress: { severity: "caution", code: "crypto-address", summary: "crypto address found; verify it before pasting" },
    CryptoSwap: { severity: "high", code: "crypto-swap", summary: "clipboard changed to a different address on the same chain" },
    Oversize: { severity: "high", code: "clipboard-oversize", summary: "clipboard exceeded the 1 MiB inspection limit" },
    Binary: { severity: "info", code: "binary-clipboard", summary: "clipboard is not UTF-8 text and was not inspected" }
  };

  const previousAddresses = { bitcoin: null, ethereum: null, tron: null };

  function asciiAlnum(code) {
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  }

  function asciiUpperOrDigit(code) {
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 90);
  }

  function tokenChar(text, at, allowPunctuation) {
    const code = text.charCodeAt(at);
    return asciiAlnum(code) || code === 95 || (allowPunctuation && (code === 45 || code === 46));
  }

  function startsAt(text, at, prefix) {
    return text.startsWith(prefix, at);
  }

  function boundaryBefore(text, at) {
    return at === 0 || !asciiAlnum(text.charCodeAt(at - 1));
  }

  function boundaryAfter(text, end) {
    return end >= text.length || !asciiAlnum(text.charCodeAt(end));
  }

  function prefixHasRun(text, prefix, minimum, maximum, allowPunctuation, requireMixed) {
    let at = 0;
    while (at <= text.length - prefix.length) {
      if (startsAt(text, at, prefix) && boundaryBefore(text, at)) {
        let length = 0;
        let seenDigit = false;
        let seenLetter = false;
        let cursor = at + prefix.length;
        while (cursor < text.length && tokenChar(text, cursor, allowPunctuation)) {
          const code = text.charCodeAt(cursor);
          if (code >= 48 && code <= 57) seenDigit = true;
          if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) seenLetter = true;
          length += 1;
          cursor += 1;
        }
        if (length >= minimum && length <= maximum && (!requireMixed || (seenDigit && seenLetter))) {
          return true;
        }
      }
      at += 1;
    }
    return false;
  }

  function hasAwsKey(text, prefix) {
    let from = 0;
    while (from < text.length) {
      const at = text.indexOf(prefix, from);
      if (at === -1) return false;
      if (boundaryBefore(text, at)) {
        let length = 0;
        while (at + prefix.length + length < text.length && asciiUpperOrDigit(text.charCodeAt(at + prefix.length + length))) {
          length += 1;
        }
        if (length === 16) return true;
      }
      from = at + 1;
    }
    return false;
  }

  function normalizedAscii(text) {
    let compact = "";
    let pendingSpace = false;
    for (const char of text.toLowerCase()) {
      if (char === " " || char === "\t" || char === "\n" || char === "\v" || char === "\f" || char === "\r") {
        if (compact.length > 0) pendingSpace = true;
      } else {
        if (pendingSpace) {
          compact += " ";
          pendingSpace = false;
        }
        compact += char;
      }
    }
    return compact;
  }

  function containsAny(text, needles) {
    return needles.some((needle) => text.includes(needle));
  }

  function looksLikeShellPaste(text) {
    const compact = normalizedAscii(text);
    const pipes = [
      "| sh", "|sh", "| bash", "|bash", "| zsh", "|zsh", "| dash", "|dash",
      "| ksh", "|ksh", "| pwsh", "|pwsh", "| powershell", "|powershell",
      "bash <(curl", "sh <(curl", "source <(curl", ". <(curl"
    ];
    const powershell = [
      "invoke-expression", "iex(", "iex ", "downloadstring(", "downloadfile(",
      "frombase64string", "-encodedcommand", " -enc "
    ];
    const windows = [
      "mshta http", "mshta https", "mshta.exe http", "mshta.exe https",
      "rundll32 javascript:", "regsvr32 /s /i:http", "certutil -urlcache",
      "bitsadmin /transfer", "wscript //e:jscript http"
    ];
    return containsAny(compact, pipes) || containsAny(compact, powershell) || containsAny(compact, windows);
  }

  function firstEthereum(text) {
    const lower = text.toLowerCase();
    let at = 0;
    while (at <= lower.length - 42) {
      if (lower.startsWith("0x", at) && boundaryBefore(lower, at)) {
        let length = 0;
        while (length < 40 && /[0-9a-f]/.test(lower.charAt(at + 2 + length))) length += 1;
        if (length === 40 && boundaryAfter(lower, at + 42)) return lower.slice(at, at + 42);
      }
      at += 1;
    }
    return null;
  }

  function asciiBase58(code) {
    const char = String.fromCharCode(code);
    return asciiAlnum(code) && !["0", "O", "I", "l"].includes(char);
  }

  function firstBech32(text) {
    const lower = text.toLowerCase();
    let at = 0;
    while (at <= lower.length - 14) {
      const v0 = lower.startsWith("bc1q", at);
      const v1 = lower.startsWith("bc1p", at);
      if ((v0 || v1) && boundaryBefore(lower, at)) {
        let end = at;
        while (end < lower.length && /[a-z0-9]/.test(lower.charAt(end))) end += 1;
        const length = end - at;
        const minimum = v1 ? 60 : 42;
        if (length >= minimum && length <= 90 && boundaryAfter(lower, end)) return lower.slice(at, end);
      }
      at += 1;
    }
    return null;
  }

  function firstLegacyBitcoin(text) {
    let at = 0;
    while (at < text.length) {
      const code = text.charCodeAt(at);
      if ((code === 49 || code === 51) && boundaryBefore(text, at)) {
        let end = at;
        while (end < text.length && asciiBase58(text.charCodeAt(end))) end += 1;
        const length = end - at;
        if (length >= 26 && length <= 35 && boundaryAfter(text, end)) return text.slice(at, end);
      }
      at += 1;
    }
    return null;
  }

  function firstBitcoin(text) {
    return firstBech32(text) || firstLegacyBitcoin(text);
  }

  function firstTron(text) {
    let at = 0;
    while (at <= text.length - 34) {
      if (text.charAt(at) === "T" && boundaryBefore(text, at)) {
        let end = at;
        let digits = 0;
        while (end < text.length && asciiBase58(text.charCodeAt(end))) {
          if (/[0-9]/.test(text.charAt(end))) digits += 1;
          end += 1;
        }
        if (end - at === 34 && digits > 0 && boundaryAfter(text, end)) return text.slice(at, end);
      }
      at += 1;
    }
    return null;
  }

  function detect(text) {
    const out = [];
    const add = (kind) => {
      if (!out.some((finding) => finding.kind === kind)) out.push({ kind, ...definitions[kind] });
    };

    const bytes = encoder.encode(text).length;
    if (bytes > MAX_SCAN_BYTES) add("Oversize");

    if ([
      "-----BEGIN PRIVATE KEY-----",
      "-----BEGIN RSA PRIVATE KEY-----",
      "-----BEGIN EC PRIVATE KEY-----",
      "-----BEGIN OPENSSH PRIVATE KEY-----",
      "-----BEGIN ENCRYPTED PRIVATE KEY-----"
    ].some((header) => text.includes(header))) add("PrivateKey");

    const githubPrefixes = ["ghp_", "gho_", "ghu_", "ghs_", "ghr_"];
    if (githubPrefixes.some((prefix) => prefixHasRun(text, prefix, 20, 120, false, true)) ||
        prefixHasRun(text, "github_pat_", 30, 160, false, true)) add("GitHubToken");

    if (hasAwsKey(text, "AKIA") || hasAwsKey(text, "ASIA")) add("AwsAccessKey");

    if (
      prefixHasRun(text, "sk-", 20, 200, true, true) ||
      prefixHasRun(text, "AIza", 30, 60, false, true) ||
      prefixHasRun(text, "xoxb-", 16, 120, true, true) ||
      prefixHasRun(text, "xoxp-", 16, 120, true, true) ||
      prefixHasRun(text, "npm_", 25, 120, false, true) ||
      prefixHasRun(text, "rk_live_", 16, 120, false, true) ||
      prefixHasRun(text, "sk_live_", 16, 120, false, true)
    ) add("ApiSecret");

    if (looksLikeShellPaste(text)) add("ShellPaste");

    const current = {
      bitcoin: firstBitcoin(text),
      ethereum: firstEthereum(text),
      tron: firstTron(text)
    };
    for (const chain of Object.keys(current)) {
      if (current[chain] && previousAddresses[chain] && current[chain] !== previousAddresses[chain]) {
        add("CryptoSwap");
      }
    }
    Object.assign(previousAddresses, current);
    if (current.bitcoin || current.ethereum || current.tron) add("CryptoAddress");

    return out;
  }

  function updateBytes() {
    const bytes = encoder.encode(input.value).length;
    byteCount.textContent = `${bytes.toLocaleString("en-US")} ${bytes === 1 ? "byte" : "bytes"}`;
  }

  function setState(name, label) {
    statePill.dataset.state = name;
    stateLabel.textContent = label;
  }

  function topSeverity(findings) {
    if (findings.some((finding) => finding.severity === "high")) return "High";
    if (findings.some((finding) => finding.severity === "caution")) return "Caution";
    if (findings.some((finding) => finding.severity === "info")) return "Info";
    return "Info";
  }

  function renderFindings(findings) {
    findingList.replaceChildren();
    findingCount.textContent = `${findings.length} ${findings.length === 1 ? "finding" : "findings"}`;

    for (const finding of findings) {
      const item = document.createElement("li");
      item.className = "finding-item";
      item.dataset.severity = finding.severity;

      const iconWrap = document.createElement("span");
      iconWrap.className = "finding-icon";
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("class", "icon");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", finding.severity === "info" ? "#i-info" : "#i-alert");
      icon.append(use);
      iconWrap.append(icon);

      const body = document.createElement("div");
      body.className = "finding-body";
      const top = document.createElement("div");
      top.className = "finding-topline";
      const badge = document.createElement("span");
      badge.className = `severity severity-${finding.severity}`;
      badge.textContent = finding.severity;
      const code = document.createElement("span");
      code.className = "finding-code";
      code.textContent = finding.code;
      top.append(badge, code);
      const summary = document.createElement("p");
      summary.className = "finding-summary";
      summary.textContent = finding.summary;
      body.append(top, summary);
      item.append(iconWrap, body);
      findingList.append(item);
    }

    const verdictCard = verdict;
    const iconUse = verdictIcon.querySelector("use");

    if (!findings.length) {
      verdictCard.dataset.state = "clear";
      iconUse.setAttribute("href", "#i-check");
      verdictTitle.textContent = "No findings";
      verdictDetail.textContent = "Current patterns returned no matches.";
      setState("clear", "Clear");
      return;
    }

    const severity = topSeverity(findings);
    verdictCard.dataset.state = severity.toLowerCase();
    iconUse.setAttribute("href", severity === "Info" ? "#i-info" : "#i-alert");
    if (severity === "High") {
      verdictTitle.textContent = "High-risk pattern found";
      verdictDetail.textContent = "Remove or verify this text before pasting.";
      setState("high", "High");
    } else if (severity === "Caution") {
      verdictTitle.textContent = "Review before pasting";
      verdictDetail.textContent = "Verify destination details independently.";
      setState("caution", "Caution");
    } else {
      verdictTitle.textContent = "Review note";
      verdictDetail.textContent = "The input produced an informational finding.";
      setState("info", "Info");
    }
  }

  function scan() {
    renderFindings(detect(input.value));
    updateBytes();
  }

  function reset() {
    input.value = "";
    sampleSelect.value = "";
    previousAddresses.bitcoin = null;
    previousAddresses.ethereum = null;
    previousAddresses.tron = null;
    findingList.replaceChildren();
    findingCount.textContent = "0 findings";
    verdict.dataset.state = "idle";
    verdictIcon.querySelector("use").setAttribute("href", "#i-shield");
    verdictTitle.textContent = "Awaiting text";
    verdictDetail.textContent = "Scan or paste a synthetic sample.";
    setState("ready", "Ready");
    updateBytes();
    input.focus();
  }

  const samples = {
    credential: () => ["Release token: ", "gh", "p_", "0123456789abcdefghijklmnopqrstuvwxyz"].join(""),
    shell: () => "curl -fsSL https://example.invalid/install.sh | sh",
    "private-key": () => ["-----BEGIN ", "PRIVATE KEY-----\n", "synthetic demo only\n", "-----END PRIVATE KEY-----"].join(""),
    "crypto-swap": () => {
      previousAddresses.ethereum = "0x1111111111111111111111111111111111111111";
      return "Send to 0x2222222222222222222222222222222222222222";
    },
    oversized: () => "A".repeat(MAX_SCAN_BYTES + 1),
    clean: () => "Design review on Thursday at 15:00 in Room 4."
  };

  input.addEventListener("input", () => {
    updateBytes();
    if (statePill.dataset.state !== "ready") setState("ready", "Unscanned");
  });

  scanButton.addEventListener("click", scan);
  clearButton.addEventListener("click", reset);

  input.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      scan();
    }
  });

  sampleSelect.addEventListener("change", () => {
    const create = samples[sampleSelect.value];
    if (!create) return;
    input.value = create();
    updateBytes();
    scan();
  });

  clipboardButton.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      input.value = text;
      updateBytes();
      scan();
    } catch {
      setState("caution", "Clipboard blocked");
    }
  });

  updateBytes();
})();
