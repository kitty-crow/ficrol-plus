# Verification and inference caching

The deterministic build and unit tests need no model. Code Guards runs separately and performs its actual semantic analysis with the pinned `vendor/code-guards` checkout.

## First use

```sh
npm ci
npm run guards:setup
python3 -m venv .cache/guards-python
.cache/guards-python/bin/python -m pip install "onnxruntime==1.31.0" "huggingface-hub>=0.26,<2" "tokenizers>=0.20,<1" "numpy>=1.26,<3"
export CODE_GUARDS_WEBGPU_PYTHON="$PWD/.cache/guards-python/bin/python"
npm run guards -- --preflight
npm run guards
```

On Windows use the virtual environment's `Scripts/python.exe` and set `CODE_GUARDS_WEBGPU_PYTHON` accordingly. The environment variable name comes from Code Guards' native worker, including its CPU mode.

The wrapper uses `--native-cpu --accelerate cache,batch,parallel --inference-cache-dir .cache/code-guards/windows` with batch size four and concurrency four. The persistent SQLite cache stores individual completed evidence windows, so unchanged windows can be reused after editing files or interrupting a scan. Models and tokenisers also use project-local caches. Cache folders are excluded from Git. The first uncached scan still runs real model inference; no guard is disabled and warnings remain failures under strict mode. Add `--offline` once the model is available locally.

Use `npm run verify` after installing the Playwright browser to build, run unit and browser tests and run the complete strict Code Guards scan. `--preflight` counts possible inference windows but does not score them and is not a substitute for a scan.
