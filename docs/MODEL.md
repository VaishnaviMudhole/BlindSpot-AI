# Model and data

[Overview](../README.md) · [Evaluation](EVALUATION.md)

BlindSpot AI is an English proposal-review adapter for [Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B). The intended user is a reviewer who can verify the proposal, check the requirements and decide which follow-up questions to ask.

## From synthetic examples to an adapter

1. **Invent a Dataset** generated 100 English proposal and checklist examples. The pilot contained no empty findings. This raised a concern that a model might learn to always report a problem.
2. **Visualize** showed that missing information was the most common finding. A separate experiment generated 30 candidate clean examples. Only 21 returned empty findings and nine needed review. These 30 are separate from the expansion counts below.
3. **Adaptive Data** used a Blueprint to steer the review toward material issues, quoted evidence and consistent JSON. The expansion produced 1,000 rows comprising 100 adapted source examples, 800 similar examples and 100 related tasks.
4. **AutoScientist** ran supervised fine-tuning with LoRA. The release contains adapter weights. The app loads the base model separately through Transformers and attaches the adapter with PEFT.

| Training setting | Value |
| --- | --- |
| Epochs | 3 |
| LoRA rank / alpha / dropout | 32 / 64 / 0 |
| Target modules | `q_proj`, `k_proj`, `v_proj`, `o_proj`, `gate_proj`, `up_proj`, `down_proj` |
| Configured learning rate | 0.00005 with cosine scheduling |
| Configured warmup ratio | 0.1 |
| Loss on prompt tokens | Disabled |

The full synthetic training corpus and AutoScientist search history are outside this repository. The included files support inference and pilot evaluation. The [Hugging Face release](https://huggingface.co/Vaishnavidm/BlindSpot-AI-4B) uses the public Qwen checkpoint identifier in the adapter config.

## Expected review format

For a checklist that requires a backup interval, a valid response could look like this.

```json
{
  "findings": [
    {
      "category": "missing_information",
      "criterion_id": "R2",
      "evidence": [],
      "explanation": "The plan mentions backups but gives no interval.",
      "question": "How often will backups run?"
    }
  ]
}
```

| Category | Evidence | Criterion ID |
| --- | --- | --- |
| `missing_information` | Empty list | Supplied requirement ID |
| `contradiction` | At least two conflicting quotes | `null` |
| `unsupported_claim` | At least one quote of a claim lacking support | `null` |
| `hidden_assumption` | At least one quote that depends on an unstated premise | `null` |

An empty result is `{"findings":[]}`. It means the model reported no concerns. Verify coverage manually. The app can highlight related text for a gap using word overlap. That highlight is a navigation aid and supplies no evidence for the missing fact.

## Responsible use

Synthetic data can reinforce stylistic patterns, oversensitive reviews and invented requirements. Verify every quoted passage and checklist reference. Avoid automated approvals or rejections. Priorities for future evaluation include more independently labeled clean proposals, paired examples before and after fixing a gap, and harder hidden assumptions.
