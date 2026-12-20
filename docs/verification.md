# Verification and inference caching

The deterministic build and unit tests need no model. Code Guards runs separately and performs its actual semantic analysis with the pinned `vendor/code-guards` checkout.

## First use

```sh
npm ci
npm run guards:setup
python3 -m venv .cache/guards-python
.cache/guards-python/bin/python -m pip install -r .github/requirements-code-guards.txt
export CODE_GUARDS_WEBGPU_PYTHON="$PWD/.cache/guards-python/bin/python"
npm run guards -- --preflight
npm run guards
```

On Windows use the virtual environment's `Scripts/python.exe` and set `CODE_GUARDS_WEBGPU_PYTHON` accordingly. The environment variable name comes from Code Guards' native worker, including its CPU mode.

The wrapper uses `--native-cpu --accelerate cache,batch,parallel --inference-cache-dir .cache/code-guards/windows` with batch size four and concurrency four. The persistent SQLite cache stores individual completed evidence windows, so unchanged windows can be reused after editing files or interrupting a scan. Models and tokenisers also use project-local caches. Cache folders are excluded from Git. The first uncached scan still runs real model inference; no guard is disabled and warnings remain failures under strict mode. Add `--offline` once the model is available locally.

Use `npm run verify` after installing the Playwright browser to build, run unit and browser tests and run the complete strict Code Guards scan. `--preflight` counts possible inference windows but does not score them and is not a substitute for a scan.


## GitHub Actions on KittyWin

Verification is scheduled for pushes to main, same-repository pull requests targeting main and manual dispatches. The jobs target the self-hosted Windows runner labelled `kittywin`, rather than the GitHub-hosted runners. Fork pull requests are excluded from execution on the trusted machine.

Strict TypeScript, unit tests, bundling/package verification, Code Guards and the two Chromium browser fixture suites are independently schedulable. Each browser job builds the shared bundles locally rather than waiting on a downloadable artefact. A single registered runner process can only execute one job at a time; multiple runners with the same label can process independent jobs concurrently. Type checking is not repeated by packaging. To run several jobs at once on KittyWin, register additional runner instances for this repository, each in its own installation and work directory with a unique runner name and the same `kittywin` label. Start with three instances if machine resources allow; the semantic scan already uses native CPU batching and concurrency. Normal verification builds and checks the distribution locally without using GitHub artifact storage. To request a downloadable distribution, manually dispatch the workflow with the `upload_artifact` input enabled; this requires available GitHub storage quota.

The complete Code Guards scan uses all rules together, including combined expectation reconciliation and native CPU batching/concurrency. A Windows PowerShell setup step sets `FICROL_PLUS_GUARDS_CACHE` to the runner account's `.cache/ficrol-plus/code-guards` directory. Model weights, tokenisers and completed evidence windows persist outside the checkout, including when a strict scan returns findings. The local wrapper defaults to project-local caching when this variable is not set. A job-level concurrency group prevents simultaneous Code Guards jobs from contending for the same inference cache. npm, pip and Playwright can reuse their normal persistent machine-local caches.

Superseded pull-request workflows are cancelled; main scans may finish. No guard is disabled and any strict finding still causes the job to fail. An inaccessible private submodule requires an authorised repository secret; the workflow never uses pull_request_target to execute untrusted pull-request code with secrets.
