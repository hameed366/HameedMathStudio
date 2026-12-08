---
name: release-engine
description: "Prepares verified releases: clean tree, version and changelog, build, quality report, deployment config, and an honest release note. Use before publishing, deploying or tagging a version."
license: Proprietary. Copyright Hameed Math.
metadata:
  author: Hameed
  version: "2.3.0"
  engine: hameed-math
---

# Release engine

## Rules
1. Local success is not deployment. Say "deployed" only after loading the live URL and checking the new version is served.
2. A release needs: passing quality gate, clean git tree, version bump, changelog entry, build output, known issues listed.
3. Deployment and production changes need the owner's explicit go-ahead.
4. Keep the previous build available for rollback; note the rollback step in the release note.
5. PWAs: bump the service worker cache version.

## Workflow
1. Run quality-gate (`run_checks.py`) so a fresh `quality-report.json` exists.
2. `python3 scripts/release_check.py <project-dir> [--build-dir dist] [--json]`. It blocks (NOT READY) when:
   - there is no quality-report.json ("nothing proves the tests ran"), or it was made for other code (fingerprint) or another version;
   - any required check is not PASS (UNTESTED/BLOCKED accepted only when named with `--allow-untested name`, and the report says so);
   - the build folder is missing, **empty**, or older than the source;
   - version numbers disagree (package.json, manifest, VERSION, CHANGELOG top entry);
   - the git tree is dirty (unless `--allow-dirty`), release-blocker markers exist, or the bug log still has open entries.
   READY means "locally verified, not deployed".
3. Walk the mandatory release gate in [references/dev-cycle.md](references/dev-cycle.md) (8 items) and attach the evidence.
4. Deploy only with approval; then verify the live URL (version string, smoke test, iPhone check) and record it.
5. Use `assets/release-note-template.md` for the final note.

## Done when
release_check reports READY, deployment (if any) verified on the live URL, release note written.
