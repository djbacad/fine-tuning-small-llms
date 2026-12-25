# Experimental design

## What counts as evidence?

The test asks whether a model can combine a known word with a known rule in a previously withheld pairing. The setup follows the general idea of [systematic generalisation tests](https://proceedings.mlr.press/v80/lake18a.html). It uses an independently implemented grammar. The model comes with linguistic knowledge from pretraining. Good performance on Velari cannot establish how it represents the rules internally.

## Split construction

The [generator](../backend/velari/language.py) enumerates 27,696 distinct English inputs and reference translations. Four subjects, twelve verbs, thirty nouns and three tenses combine with optional plural, negative and question markers. Mass nouns cannot take plurals. The verb *drink* can take water, tea, milk, juice or coffee. These constraints keep the exercise finite, though some sentences still sound odd.

The split uses seed 3407. It reserves entire linguistic patterns before sampling the training data. The six demonstration rows come from training. The example *We will drink water* is explicitly included as the first future test. The next 99 are sampled. The development set contains 128 familiar-pattern sentences. No development or training row contains a reserved combination.

| Group | Definition | Question |
|---|---|---|
| Withheld futures | Future tense with *drink*, *bring*, *choose* or *find* and a familiar noun | Can a known verb take a new suffix? |
| Stacked rules | A negated past verb with a plural object | Can three familiar operations combine? |
| New sentences | Unseen sentences from the same pool of patterns as training | Can familiar pieces be recombined? |
| New nouns | *Drum*, *kite*, *bell*, *star*, *ring* or *spoon*, excluding the two held-out grammar patterns | Can a model use dictionary information at inference? |
| Training replay | A sample of 100 of the 1,024 training rows | Did the adapter retain the examples? |

The groups have different information requirements. They are reported individually. Averaging replay with the held-out tests would reward memorisation.

## What changes between methods?

All methods use the same local checkpoint, Qwen chat template with thinking disabled, greedy decoding, 20 new tokens at most and BF16 inference. Both adapters stay unmerged. Each model sees only the English query and its assigned prompt. References and grammatical tags are kept on the scoring side.

| Method | Adapter | Prompt material |
|---|---|---|
| Untuned | None | Instruction and English input |
| Few-shot | None | Same instruction and six training examples |
| Full guide | None | Rules, all 46 dictionary cards and six examples |
| Vector RAG | None | Rules, three retrieved cards and six examples |
| LoRA | BF16 training | Same short prompt as untuned |
| QLoRA | 4-bit training | Same short prompt as untuned |
| LoRA + RAG | BF16 training | Identical prompt to vector RAG |
| QLoRA + RAG | 4-bit training | Identical prompt to vector RAG |

The retriever represents each English dictionary key as a sparse vector of binary word indicators. It includes irregular past-tense and plural aliases. Cosine similarity ranks the keys against the English input. Only positive matches are eligible. No dense embedding service or search over complete training answers is involved. Recall at three measures how many of the subject, noun and verb roots were retrieved. Matching English words is easy here. The difficult part is combining the roots in the right order with the right affixes.

Compare full guide with vector RAG to study dictionary selection under the same rules and demonstrations. Compare untuned with either adapter to study fine-tuning with the short prompt. Compare the three retrieval arms to study the effect of adaptation with identical evidence. Adding the retrieval prompt to an adapter also changes instruction length, rules and demonstrations. This change can disrupt a model trained entirely on short prompts.

## Training

[Unsloth](https://unsloth.ai/docs/get-started/install) loads the model and injects rank-16 adapters with alpha 32 and zero dropout into Q, K, V, attention output, gate, up and down projections across 28 layers. Only the adapter tensors receive parameter updates. The script disables automatic 8-bit execution of the LoRA base. It checks BF16 projection weights on the LoRA model and verifies the presence of 4-bit linear layers on QLoRA.

The [training loop](../backend/train.py) renders each user message and the assistant prefix. It appends the reference translation and the end-of-sequence token. Prompt and right-padding labels are set to `-100`. The causal model shifts labels internally. Cross-entropy is therefore computed on completion tokens, including the stop token.

Two microbatches of eight feed each AdamW update. Gradients are clipped to norm 1. The learning rate warms up over the first 5% of updates rounded down, then decays from 0.0005 with a cosine schedule. Both runs use four epochs and save the final adapter. Training and validation losses are means of the microbatch losses.

The follow-up uses the first 256 examples of the original 1,024 and a batch of 64 for evaluation. Each model is tested on all 2,000 withheld futures in generator order. This diagnostic reuses the main test cases and is not an independent replication. Only four verbs are withheld. Equal-weight verb accuracy is the arithmetic mean of their individual rates, regardless of how many objects each verb accepts.

## Measurements

- **Exact match** lowercases the output, collapses whitespace and removes final periods. Other punctuation, extra prose and wrong affixes count as errors.
- **Vocabulary** is the fraction of the expected subject, noun and verb roots found in recognisable forms anywhere in the output.
- **Word order** checks the subject, noun and verb positions against the grammar. An optional fourth token must be `ve?`. A sentence can have valid order and wrong words.
- **Tense and negation** check the suffix and prefix of a recognised verb in position three. **Noun number** checks a recognised noun in position two. **Question form** requires valid order and the correct presence or absence of `ve?`. Invalid or missing tokens fail the relevant checks.
- **Peak memory** uses PyTorch peak allocated bytes in separate processes across model setup, training and validation. Reserved memory is recorded separately. Other processes, driver allocations and the desktop are outside this metric.
- **Training seconds** include forward passes, backpropagation, optimiser steps and first-use kernel compilation inside the loop. They exclude loading, validation and saving. **Adapter size** counts the saved safetensors file.
- **Median latency** uses 11 individual validation requests after one warm-up per method. It includes retrieval, prompt formatting, tokenisation, synchronised generation and decoding. Loading and adapter selection are excluded. Answer lengths vary. The separate throughput measurement uses batches of 32 for the main test.

The generator always produces canonical targets. Exact match would be too restrictive for free-form natural translation with multiple valid answers. Results apply to this grammar, these prompts and this seed. Fixing the update count across data budgets, repeating training seeds and varying the invented vocabulary would make useful follow-up controls.
