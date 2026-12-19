# Developer guide

[Overview](../README.md) · [Setup](SETUP.md)

```mermaid
flowchart LR
  A[Proposal and checklist] --> B[Workspace]
  C[Saved examples] --> B
  B --> D{Live connection}
  D --> E[Colab callback]
  D --> F[Local Python server]
  E --> G[Prompt builder]
  F --> G
  G --> H[Qwen3.5-4B + BlindSpot LoRA]
  H --> I[JSON and basic field checks]
  I --> B
  B --> J[Review and export]
```

## Source map

| File | Responsibility |
| --- | --- |
| `index.html`, `style.css`, `icons.js` | Workspace shell, styles and icons |
| `app.js` | Review rendering, evidence, checklist navigation |
| `editor.js` | Inputs, live requests, saved reviews and pilot metrics |
| `server.py` | Local HTTP routes, PDF parsing, output checks |
| `review.py` | Model loading, prompt template and generation |
| `bundle.py` | Standalone HTML and Colab notebook generation |
| `benchmark.py`, `score.py` | Paired generation and offline scoring |

The server accepts JSON POST requests on `/status`, `/pdf` and `/review`. The review payload uses strings named `check` and `text`. PDF extraction accepts base64 in `file`. Check returned JSON for an `error` field. Colab uses notebook callbacks and a background worker so the interface can poll progress and request cancellation.

## Rebuild and test

Use Python 3.12 and Node.js 22 from the repository root. These offline checks need no model access after installing pypdf.

```sh
python -m pip install pypdf
python -m unittest -v
python score.py
python bundle.py
node test.cjs
```

Edit source files first. Rebuild and commit `BlindSpot.html` and `BlindSpot_Live.ipynb` together. The build also produces two ignored helpers for existing Colab sessions. The notebook embeds the app and saved examples, so inspect any replacement fixtures before distribution.

Python tests exercise input limits, error handling and mocked review output. The JavaScript harness uses a simulated DOM to exercise ten cases, missing-information navigation and repeat inference caching. CI also checks that the published audit matches the saved predictions.

For a manual smoke test, open the standalone file, select the attendance contradiction, inspect R2 in the checklist and export JSON. In a fresh GPU session, check that changing one requirement triggers inference and an identical repeat reuses the cached review. Keep all API keys, personal proposals, local environments and weight files outside commits.
