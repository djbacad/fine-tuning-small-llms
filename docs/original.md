# Original 46-word experiment

This study used Qwen3 1.7B, 12 verbs, 30 nouns and four subjects. Its vocabulary, sampling and prompts differ from the current three-model benchmark. Git commit `bb834dd` and these reports preserve the earlier experiment.

- [Main benchmark](../results/main.json)
- [Follow-up with 256 training pairs](../results/futures-small.json)
- [Follow-up with 1,024 training pairs](../results/futures-main.json)

Each cell below is the number of complete translations that matched the reference out of 100. The first four columns are disjoint from training and validation. Replay deliberately uses training examples.

| Method | Withheld futures | Stacked rules | New sentences | New nouns | Replay | Median ms |
|---|---:|---:|---:|---:|---:|---:|
| Untuned | 0 | 0 | 0 | 0 | 0 | 510.1 |
| Six examples | 0 | 0 | 0 | 0 | 1 | 399.1 |
| Full guide | 1 | 0 | 4 | 1 | 3 | 368.3 |
| Vector RAG | 0 | 0 | 1 | 0 | 1 | 403.7 |
| LoRA | 58 | 100 | 100 | 0 | 100 | 719.5 |
| QLoRA | 81 | 100 | 100 | 0 | 100 | 776.0 |
| LoRA + RAG | 61 | 94 | 81 | 46 | 71 | 751.2 |
| QLoRA + RAG | 37 | 87 | 72 | 24 | 66 | 730.4 |

**The two adapters handled familiar rules well, but generalised unevenly.** They translated every sampled combination of past tense, negation and plural objects. Neither could supply an invented noun it had never encountered. The retrieval prompt helped with new words and often hurt familiar translations. For example, QLoRA fell from 81 to 37 correct on withheld futures.

**A successful lookup does not guarantee a correct translation.** The sparse retriever found all three relevant roots on every test item. Untuned Qwen with the retrieval prompt still got only one new sentence exactly right. The retrieved context also includes the rules and six examples. A comparison with a short instruction alone changes all three things.

### A closer look at future tense

Only three of the original 100 future questions used *drink*. A follow-up enumerated **all 2,000** valid future sentences for the four withheld verbs using familiar nouns. This includes the original 100. The two data budgets use nested training sets.

| Training pairs | Method | Steps | Bring (640) | Choose (640) | Drink (80) | Find (640) | Overall | Equal weight per verb |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 256 | LoRA | 64 | 21 | 32 | 0 | 0 | 2.65% | 2.07% |
| 256 | QLoRA | 64 | 0 | 42 | 0 | 3 | 2.25% | 1.76% |
| 1,024 | LoRA | 256 | 290 | 354 | 12 | 318 | 48.70% | 41.33% |
| 1,024 | QLoRA | 256 | 619 | 636 | 18 | 320 | 79.65% | 67.15% |

The verb columns give counts. There are fewer cases for *drink* because it takes only five beverages. QLoRA translated 636 of 640 cases of *choose*, but only 18 of 80 cases of *drink*. The latter appeared just eight times in training. The experiment does not isolate why performance differs by verb.

Both sizes ran for four epochs. More data also means more optimiser steps, so these numbers cannot isolate the effect of dataset size alone.

### Training cost on one RTX 4070 Laptop GPU

| 1,024 pairs | Peak GPU allocation | Training time | Validation time | Adapter |
|---|---:|---:|---:|---:|
| LoRA, BF16 base | 4,234.6 MiB | 84.12 s | 4.48 s | 66.55 MiB |
| QLoRA, 4-bit base | 2,281.9 MiB | 97.20 s | 5.37 s | 66.55 MiB |

QLoRA used **46.1% less peak allocated memory** and **15.5% more training time**. Both adapters have 17,432,576 trainable parameters. Results describe one checkpoint, one synthetic language, one data split and one training seed. Fine-tuning used short prompts, and no search was performed for an optimal guide prompt. The experiment provides no general ranking of LoRA, QLoRA or retrieval for other tasks.
