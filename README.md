# BlindSpot AI

**Review a software proposal against its requirements.** BlindSpot pairs each concern with a question the author can answer. Select a finding to inspect the source text or jump to the requirement that needs clarification.

**[Open in Google Colab](https://colab.research.google.com/github/VaishnaviMudhole/BlindSpot-AI/blob/main/BlindSpot_Live.ipynb)** · [Hugging Face weights](https://huggingface.co/Vaishnavidm/BlindSpot-AI-4B) · [Kaggle model](https://www.kaggle.com/models/vaishnavimudhole/blindspot-ai-4b) · [Evaluation](docs/EVALUATION.md)

![BlindSpot highlights two conflicting sentences in the saved attendance proposal and asks how verification works offline.](docs/screenshots/workspace.png)

## Try the attendance proposal

Download the repository with **Code → Download ZIP**, extract it and open **[BlindSpot.html](BlindSpot.html)** in a browser. No installation or GPU is needed for saved reviews.

The opening example promises offline attendance, then requires a continuous cloud connection for every record. Select **Contradiction** to compare both sentences.

### What if the requirement is missing?

Open **Missing information** and check **R2**. The proposal says where facial images are stored but gives no retention policy. BlindSpot highlights the related sentence in amber and shows the unmet requirement above it. The amber passage provides context only.

![The R2 privacy and retention requirement appears above the related storage sentence, alongside the model’s follow-up question.](docs/screenshots/missing-information.png)

| In the [saved review](attendance.json) | What the reviewer can ask |
| --- | --- |
| Conflicting offline and cloud requirements | How will attendance be verified during an outage? |
| A 99.9% accuracy guarantee | Which test supports that figure? |
| Missing privacy and retention details | Who can access the images and when are they deleted? |

Open **Benchmarks** to explore ten more examples. Export a review as JSON or text before closing the page.

## Review a new proposal

1. [Launch the notebook in Colab](https://colab.research.google.com/github/VaishnaviMudhole/BlindSpot-AI/blob/main/BlindSpot_Live.ipynb) or [view its source on GitHub](BlindSpot_Live.ipynb).
2. Choose **Runtime → Change runtime type → T4 GPU**. Start a fresh session and run the three code cells in order.
3. In the final cell, look for **Model connected**. Choose **New review**, paste a proposal, enter one numbered requirement per line and choose **Analyze proposal**.

The notebook downloads Qwen3.5-4B and the trained BlindSpot LoRA adapter. Colab processes your input in its cloud runtime. Use fictional or non-sensitive examples. A saved T4 run generated 314 tokens in 158 seconds. Allow time for the first download and generation.

For a local CUDA installation, PDF support and troubleshooting, see the [setup guide](docs/SETUP.md).

## What changed after fine-tuning?

We compared the base model and the adapter on the same ten English proposals. The clearest gain was consistent JSON structure. BlindSpot also recovered two additional category matches at the cost of two additional false positives.

| Pilot measure | Qwen3.5-4B | BlindSpot AI |
| --- | ---: | ---: |
| Strict output schema | 1/10 | **10/10** |
| Category precision | 53.3% | 52.6% |
| Category recall | 61.5% | **76.9%** |
| Category F1 | 57.1% | **62.5%** |
| Clean proposals correctly cleared | 0/4 | 0/4 |

**Keep a human reviewer in the loop.** Both models flagged every clean proposal and missed all three hidden-assumption cases. These pilot scores measure category presence per proposal. They cannot tell you whether every explanation is correct.

![Benchmark dashboard comparing Qwen and BlindSpot across five measures, with ten saved cases available for inspection.](docs/screenshots/benchmarks.png)

Run `python score.py` to reproduce the table from [saved predictions](benchmark.json) without a GPU. See [how scoring works](docs/EVALUATION.md) and the [per-category CSV](BlindSpot_audit.csv).

## How it was built

For the [Adaptive Intelligence Challenge](https://hackculture.io/hackathons/adaptive-intelligence-challenge), we generated synthetic proposals with Adaption Adaptive Data, examined finding patterns in Visualize, expanded the dataset to 1,000 rows and fine-tuned Qwen3.5-4B with AutoScientist. The downloadable adapter requires the [base model](https://huggingface.co/Qwen/Qwen3.5-4B).

- [Training and output specification](docs/MODEL.md) covers data composition, LoRA settings and evidence rules.
- [Developer guide](docs/DEVELOPMENT.md) explains the app, notebook build and tests.
- [Setup and troubleshooting](docs/SETUP.md) covers saved, local and Colab modes.

## License

[Apache 2.0](LICENSE). Included Lucide icons have [separate license notices](lucide-license.txt). See the linked model pages for the base weights and adapter.

Built by Vaishnavi Mudhole.
