# Evaluation protocol

[Overview](../README.md) · [Predictions](../benchmark.json) · [CSV](../BlindSpot_audit.csv)

The pilot has ten distinct prompts, six with reference issues and four labeled clean. The attendance walkthrough is separate. Each row stores a prompt, a reference completion, the base model answer and the BlindSpot answer. Results are exploratory. Independence from every synthetic training example has not been established.

## Reproduce the published numbers

Run `python score.py` at the repository root. The scorer uses the Python standard library and writes `BlindSpot_audit.csv`. The saved answers remain unchanged.

A category counts once per proposal, even if several requirements have the same issue. For example, missing R1 and R2 contributes one missing-information category and two missing criterion IDs. The scorer compares sets of (proposal ID, category) pairs and reports criterion IDs separately.

| Count | Qwen | BlindSpot |
| --- | ---: | ---: |
| True positives | 8 | 10 |
| False positives | 7 | 9 |
| False negatives | 5 | 3 |
| Exact category sets after normalization | 1/10 | 1/10 |
| Valid JSON | 10/10 | 10/10 |
| Strict schema | 1/10 | 10/10 |
| Exact quote substrings among supplied quotes | 18/18 | 14/14 |

Micro precision divides true positives by all predicted pairs. Recall divides true positives by the 13 reference pairs. F1 is their harmonic mean. Undefined precision is left blank in the CSV.

**Why the scores differ.** Category scoring accepts a bare array or a wrapped findings object so format errors do not hide correct categories. Strict schema scoring requires the wrapper, the expected fields, evidence counts and criterion ID format. Quotation matching is a separate substring check. It cannot establish whether a conclusion follows from a quote.

BlindSpot found all five reference missing-information categories but added four extra ones. At the individual requirement level it recovered 12 of 15 missing IDs. Both models missed all three hidden-assumption labels. On the four clean cases the adapter produced seven findings and Qwen produced eight. Both cleared zero clean cases.

## Generate fresh answers

Follow the [local GPU setup](SETUP.md), then run these commands without the local server holding GPU memory.

```sh
python benchmark.py
python score.py rerun.json
```

The runner loads one model, disables its adapter for each baseline prediction, then restores the adapter for the same prompt. It uses greedy decoding with thinking disabled, one beam and a 1,536-token generation limit. It saves progress in `rerun.json`. Move that file aside before another run. Score all ten completed pairs to create `rerun.audit.csv`.

Fresh generations can vary with model revisions, hardware and library versions. The scorer expects parseable answers with finding objects for category counts. Inspect malformed generations separately if a rerun fails. The app displays the original pilot metrics and does not automatically import reruns.
