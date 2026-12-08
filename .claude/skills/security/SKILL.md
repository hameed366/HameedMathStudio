---
name: security
description: "Protects app data and code: secrets scanning, input validation, server-side authorization, safe DOM use, privacy for student data. Use for any app with users, storage, APIs or deployment."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Security & privacy

## Rules
1. No secrets in code or git: use environment variables / platform secret stores; commit `.env.example` only. Rotate anything that leaked.
2. Validate and sanitise every input on the server; client checks are UX only.
3. Authorization on the server for every request (teacher vs student vs parent); never trust IDs from the client.
4. DOM: use `textContent`, not `innerHTML` with data; if HTML is needed, sanitise (DOMPurify). No `eval`/`new Function`.
5. Student data is sensitive (often minors): collect the minimum, avoid third-party trackers, document storage location and retention.
6. HTTPS only; set CSP, `X-Content-Type-Options`, `Referrer-Policy` where the host allows.
7. Dependencies: `npm audit` / `pip-audit` before release; pin versions.
8. No destructive operations (data deletion, migrations, force pushes) without explicit approval.

## Workflow
1. `python3 scripts/secret_scan.py <project-dir>` (masks matches in output).
2. Review flagged risky patterns (innerHTML, eval, SQL concatenation, http fetch).
3. Run `npm audit --omit=dev` or `pip-audit` if available; report results or that they could not run.

## Done when
0 secrets found, risky patterns fixed or justified, audit results reported.
