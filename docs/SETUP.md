# Running BlindSpot AI

[Back to overview](../README.md)

| Mode | Saved reviews | New model predictions | Searchable PDFs |
| --- | --- | --- | --- |
| Open `BlindSpot.html` | Yes | No | No |
| `python server.py` | Yes | No | Yes |
| `python server.py --live` | Yes | Yes | Yes |
| Colab notebook on a GPU | Yes | Yes | Yes |

## Colab

Upload [BlindSpot_Live.ipynb](../BlindSpot_Live.ipynb) to [Colab](https://colab.research.google.com/). Choose a fresh GPU session. The first cell installs dependencies, the second loads the base model and adapter, and the third connects the interface. The opening attendance case is always a saved example.

Choose **New review** and try the following checklist.

```text
R1: Define how offline editing works.
R2: State the backup interval.
```

Paste this proposal into the proposal field.

> Staff can edit every document without internet access. Each edit requires an immediate reply from our cloud server before it is accepted.

Check whether the model notices both the conflicting requirements and the missing interval. Select a finding to inspect its evidence. Editing either the checklist or proposal triggers a new inference. An identical repeat can reuse a result from the current session.

## Local installation

Run commands from the repository root. Python 3.12 is a good starting point. Create a virtual environment with `python -m venv .venv`. Activate it with `.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` on macOS or Linux.

For saved reviews with PDF extraction, run these commands.

```sh
python -m pip install pypdf
python server.py
```

For live inference, first install a CUDA build of PyTorch suitable for your NVIDIA GPU. Then run the following commands.

```sh
python -m pip install -r requirements.txt
python -c "import torch; print(torch.cuda.is_available())"
python server.py --live
```

The CUDA check should print `True`. Open [the local workspace](http://127.0.0.1:7865) after the server starts. Stop it with Ctrl+C. Keep this development server on localhost. It has no user authentication.

## Troubleshooting

- **GPU out of memory** — Restart the Colab session and run each cell once. Loading a second copy can exhaust T4 memory.
- **Review seems stuck** — Check `print(_bs_job.get("tokens"), _bs_job.get("running"))` in a new Colab cell. If the job finished, recover its output with `print(_bs_job.get("result"))`. Avoid restarting until you save the result.
- **PDF has no text** — Use a searchable PDF up to 5 MB and 30 pages. Scanned images need OCR first. You can also paste text.
- **Incomplete JSON** — Shorten the proposal and checklist. The server limits the complete prompt to 16,000 characters and generation to 1,536 new tokens.
- **History disappeared** — Reviews are held in memory. Export important results before refreshing or disconnecting. Keep sensitive documents out of shared notebooks and exports.
