#!/usr/bin/env python3
"""Scan a project for committed secrets and risky client-side patterns (stdlib only).

Secrets: private keys, AWS/GCP/Stripe/GitHub/OpenAI/Anthropic/Slack tokens, generic
api_key/password assignments, committed .env files. Risky code: eval/new Function,
innerHTML / dangerouslySetInnerHTML with variables, document.write, http:// API calls,
SQL built by string concatenation.
Usage: secret_scan.py PATH [--json]      Exit: 0 clean, 1 secrets/risks found, 2 usage.
Matches are masked in the output; never paste real secrets into reports.
"""
import argparse, json, os, re, sys

SECRETS = [
    ("private-key", re.compile(r"-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
    ("aws-key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("google-api-key", re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b")),
    ("stripe-live", re.compile(r"\b(sk|rk)_live_[0-9a-zA-Z]{20,}\b")),
    ("github-token", re.compile(r"\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|github_pat_[A-Za-z0-9_]{50,}")),
    ("openai-key", re.compile(r"\bsk-(proj-)?[A-Za-z0-9_\-]{32,}\b")),
    ("anthropic-key", re.compile(r"\bsk-ant-[A-Za-z0-9_\-]{30,}\b")),
    ("slack-token", re.compile(r"\bxox[abpors]-[A-Za-z0-9-]{10,}\b")),
    ("generic-assignment", re.compile(r"(?i)\b(api[_-]?key|secret|password|passwd|token)\b\s*[:=]\s*[\"'][^\"'\s]{8,}[\"']")),
]
RISKS = [
    ("eval", "warning", re.compile(r"\beval\s*\(|new\s+Function\s*\(")),
    ("innerhtml-var", "warning", re.compile(r"\.innerHTML\s*[+]?=\s*(?![\"'`]\s*[;<]?)[^;\n]*[\w)\]]|dangerouslySetInnerHTML")),
    ("document-write", "warning", re.compile(r"document\.write\s*\(")),
    ("http-fetch", "warning", re.compile(r"fetch\(\s*[\"']http://(?!localhost|127\.0\.0\.1)")),
    ("sql-concat", "warning", re.compile(r"(?i)(select|insert|update|delete)\s.+\b(from|into|set|where)\b.*[\"'`]\s*\+\s*\w")),
]
SKIP = {"node_modules", ".git", "dist", "build", ".next", "vendor", "__pycache__"}
TEXT_EXT = (".js", ".mjs", ".cjs", ".ts", ".jsx", ".tsx", ".vue", ".svelte", ".py", ".json", ".yml", ".yaml", ".toml", ".html", ".env", ".sh", ".rb", ".php", ".go", ".java", ".kt", ".swift", ".ini", ".cfg", ".txt", ".md")


def mask(s):
    return s[:4] + "…" + s[-2:] if len(s) > 8 else "…"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path"); ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    if not os.path.exists(a.path):
        print("not found", file=sys.stderr); sys.exit(2)
    F = []
    walk = [(os.path.dirname(a.path), [], [os.path.basename(a.path)])] if os.path.isfile(a.path) else os.walk(a.path)
    for root, dirs, files in walk:
        dirs[:] = [d for d in dirs if d not in SKIP]
        for fn in files:
            fp = os.path.join(root, fn)
            if fn.startswith(".env") and not fn.endswith((".example", ".sample", ".template")):
                F.append(dict(severity="error", rule="env-file", file=fp, line=0, match="committed .env file; add to .gitignore and rotate its secrets"))
            if not (fn.endswith(TEXT_EXT) or fn.startswith(".env")) or os.path.getsize(fp) > 2_000_000:
                continue
            for n, line in enumerate(open(fp, encoding="utf-8", errors="replace"), 1):
                for rule, rx in SECRETS:
                    for m in rx.finditer(line):
                        if rule == "generic-assignment" and re.search(r"(?i)(example|placeholder|changeme|your[_-]|xxx|\*\*\*|process\.env|os\.environ)", line):
                            continue
                        F.append(dict(severity="error", rule=rule, file=fp, line=n, match=mask(m.group(0))))
                if fn.endswith((".js", ".mjs", ".ts", ".jsx", ".tsx", ".vue", ".svelte", ".html", ".py", ".php")):
                    for rule, sev, rx in RISKS:
                        if rx.search(line):
                            F.append(dict(severity=sev, rule=rule, file=fp, line=n, match=line.strip()[:80]))
    e = sum(x["severity"] == "error" for x in F); w = len(F) - e
    if a.json:
        print(json.dumps({"errors": e, "warnings": w, "findings": F}, indent=2))
    else:
        for x in F:
            print(f"{x['severity'].upper():7} {x['file']}:{x['line']} [{x['rule']}] {x['match']}")
        print(f"\nSecurity scan: {e} secret(s)/error(s), {w} risky pattern(s)")
    sys.exit(1 if F else 0)


if __name__ == "__main__":
    main()
