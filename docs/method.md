# Experimental design

## What counts as evidence?

The test asks whether a model can combine a known word with a known rule in a previously withheld pairing. The setup follows the general idea of [systematic generalisation tests](https://proceedings.mlr.press/v80/lake18a.html). It uses an independently implemented grammar. The model comes with linguistic knowledge from pretraining. Good performance on Velari cannot establish how it represents the rules internally.

## Split construction

The [grammar](../backend/velari/language.py) defines 738,624 distinct English inputs and reference translations. The [dictionary](../backend/velari/vocabulary.py) contains four subjects, 32 verbs and 264 nouns. Count nouns take *the* and include irregular plurals such as *mice* and *children*. The 32 mass nouns take no article or plural. *Drink* can take any of 12 beverages. Other verbs accept any noun, so sentences can sound surprising. This is a test of grammatical composition.

With seed 3407, the sampler first reserves four disjoint test groups of 100 and 128 development examples. It then builds the training set from six demonstrations followed by shuffled cycles through all 232 familiar nouns. Even the first 256 examples cover all familiar nouns and verbs. The number of examples per verb varies. In the 1,024 training examples, *drink* occurs three times, *bring* 23 times, *choose* 16 times and *find* 23 times. Future-tense test cases are balanced at 25 per withheld verb. A few sentences, including *We will drink water* and *I like pizza*, are fixed so readers can compare the same examples across runs.

| Group | Definition | Question |
|---|---|---|
| Withheld futures | Future tense with *drink*, *bring*, *choose* or *find* and a familiar noun | Can a known verb take a new suffix? |
| Stacked rules | A negated past verb with a plural object | Can three familiar operations combine? |
| New sentences | Unseen sentences from the same pool of patterns as training | Can familiar pieces be recombined? |
| New nouns | 32 nouns excluded from training and development, tested without the two held-out grammar patterns | Can a model use dictionary information at inference? |
| Training replay | The six demonstrations plus 94 sampled training rows | Did the adapter retain the examples? |

The groups have different information requirements. They are reported individually. Averaging replay with the held-out tests would reward memorisation. Some invented roots resemble familiar words, such as *robot* → *robo* and *pearl* → *perla*. A model can sometimes guess them. The 100 new-noun examples reuse 32 nouns, so multiple sentences may reward the same guess.

## What changes between methods?

[Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B), [SmolLM2 1.7B Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct) and [OLMo 2 1B Instruct](https://huggingface.co/allenai/OLMo-2-0425-1B-Instruct) each use their own fixed checkpoint and native chat template. Thinking is disabled for Qwen. The English content, order of examples, sampling seed, greedy decoding, limit of 20 new tokens and BF16 inference are shared. Each model gets its own two unmerged adapters. The viewer checks the training digest and the ordered test cases before comparing results. Each model sees only the English query and its assigned prompt. References and grammatical tags are kept on the scoring side.

| Method | Adapter | Prompt material |
|---|---|---|
| Untuned | None | Instruction and English input |
| Few-shot | None | Same instruction and six training examples |
| Full guide | None | Rules, all 300 dictionary cards and six examples |
| Vector RAG | None | Rules, three retrieved cards and six examples |
| LoRA | BF16 training | Same short prompt as untuned |
| QLoRA | 4-bit training | Same short prompt as untuned |
| LoRA + RAG | BF16 training | Identical prompt to vector RAG |
| QLoRA + RAG | 4-bit training | Identical prompt to vector RAG |

The retriever represents each English dictionary key as a sparse vector of binary word indicators. It includes irregular past-tense and plural aliases. Cosine similarity ranks the keys against the English input. Only positive matches are eligible. No dense embedding service or search over complete training answers is involved. Recall at three measures how many of the subject, noun and verb roots were retrieved. Matching English words is easy here. The difficult part is combining the roots in the right order with the right affixes.

Compare full guide with vector RAG to study dictionary selection under the same rules and demonstrations. Compare untuned with either adapter to study fine-tuning with the short prompt. Compare the three retrieval arms to study the effect of adaptation with identical evidence. Adding the retrieval prompt to an adapter also changes instruction length, rules and demonstrations. This change can disrupt a model trained entirely on short prompts.

## Training

[Unsloth](https://unsloth.ai/docs/get-started/install) loads the model and injects rank-16 adapters with alpha 32 and zero dropout into Q, K, V, attention output, gate, up and down projections in each transformer layer. Only the adapter tensors receive parameter updates. The script disables automatic 8-bit execution of the LoRA base. It checks BF16 projection weights on the LoRA model and verifies the presence of 4-bit linear layers on QLoRA.

The [training loop](../backend/train.py) renders each user message and the assistant prefix. It appends the reference translation and the end-of-sequence token. Prompt and right-padding labels are set to `-100`. The causal model shifts labels internally. Cross-entropy is therefore computed on completion tokens, including the stop token.

Two microbatches of eight feed each AdamW update. Gradients are clipped to norm 1. The learning rate warms up over the first 5% of updates rounded down, then decays from 0.0005 with a cosine schedule. The six main benchmark runs use four epochs and save the final adapter. Training and validation losses are means of the microbatch losses.

The original Qwen-only follow-up used a different 46-word grammar and exhaustively evaluated 2,000 withheld futures. Those archived results are labelled separately. The optional new study uses the first 256 examples from the expanded split and evaluates all 20,928 eligible future sentences. This diagnostic reuses the main test cases. The verb average gives all four verbs equal weight regardless of their number of valid objects.

## Epoch analysis

The experiment uses two training schedules for each model and adapter. The four-epoch schedule compares translation methods. The [12-epoch schedule](../scripts/epochs.ps1) tracks how each adapter changes with practice. Both start from the same base models and use the same training examples, seeded ordering, adapter settings and 128 validation sentences. One pass through 1,024 sentences at 16 per update takes 64 updates.

| Schedule | Total updates | Warm-up updates | Saved epochs | Used for |
|---|---:|---:|---|---|
| 4 epochs | 256 | 12 | 4 | Translator and eight-method benchmark |
| 12 epochs | 768 | 38 | 1, 2, 4, 6, 8, 10, 12 | Training → Epoch analysis |

The learning rate is still relatively high at update 256 of a 768-update run. The two epoch-4 scores can differ even with the same seed. The app compares epochs 4 and 12 **within the longer run**. That comparison tracks the effect of continuing along the same schedule. It cannot tell us whether a schedule designed to stop at four would beat one designed to stop at twelve across training seeds.

### Reading the curves

1. **Training loss** averages the errors on correct answer tokens as the model updates during that epoch. **Validation loss** evaluates the weights at the end of the epoch on separate examples without updating them. The viewer uses a logarithmic loss axis. Each vertical grid interval represents a factor of ten.
2. **Best saved checkpoint** uses the lowest validation loss among the seven available adapters, with ties going to the earliest. The viewer also notes if a lower loss occurred between saves. This rule uses the reported losses rounded to five decimal places. Validation covers familiar patterns, so it may favour a different epoch than a test of withheld grammar.
3. **Signs of overfitting** flags the first pair of consecutive intervals where training loss falls and validation loss rises in both. This is a visual prompt to inspect the curves. A brief rise can be noise, especially on 128 examples. There is no automatic early stopping.
4. **Exact match** measures generated translations against references. Each point uses the same sentences in the same order. Lines between points are visual guides. **Best observed** describes the highest recorded score for the selected group. Looking at multiple test results to pick a checkpoint would bias a final evaluation, so this value never determines the validation choice.
5. **Extra training** subtracts cumulative training time after epoch 4 from time after epoch 12. It omits model loading, validation and writing checkpoints. GPU clocks and other work on the laptop can change timings.

The [evaluator](../backend/epochs.py) checks each training configuration and loads the stored weights without merging them into the base. Both adapters see the short instruction without retrieval and generate greedily on the original BF16 model. Each checkpoint translates the five benchmark groups and the 128 validation examples. The [reports](../results/epochs/) store 42 × 628 = 26,376 responses with seven metrics per group. The first 500 rows match the benchmark, including 100 training examples used for replay. Only the remaining 400 benchmark examples are held out. The 128 validation examples are separate from all five groups.

The comparison table pairs responses by sentence. **Fixed** counts wrong answers at epoch 4 that match at epoch 12. **New errors** counts correct answers at epoch 4 that fail at epoch 12. Net change in percentage points is 100 × (fixed − new errors) / group size. The app computes it from the underlying counts before rounding. Click either count to read both answers alongside the reference.

To audit a reply, choose the same index in `cases` and `runs[method].checkpoints[j].outputs`. Each checkpoint records the SHA-256 digest of its adapter file. The CSV includes all twelve loss measurements per run and leaves generation fields blank for unsaved epochs. The viewer reads the saved results even on a machine without a GPU.

## Measurements

- **Exact match** lowercases the output, collapses whitespace and removes final periods. Other punctuation, extra prose and wrong affixes count as errors.
- **Vocabulary** is the fraction of the expected subject, noun and verb roots found in recognisable forms anywhere in the output.
- **Word order** checks the subject, noun and verb positions against the grammar. An optional fourth token must be `ve?`. A sentence can have valid order and wrong words.
- **Tense and negation** check the suffix and prefix of a recognised verb in position three. **Noun number** checks a recognised noun in position two. **Question form** requires valid order and the correct presence or absence of `ve?`. Invalid or missing tokens fail the relevant checks.
- **Peak memory** uses PyTorch peak allocated bytes in separate processes across model setup, training and validation. Reserved memory is recorded separately. Other processes, driver allocations and the desktop are outside this metric.
- **Training seconds** include forward passes, backpropagation, optimiser steps and first-use kernel compilation inside the loop. They exclude loading, validation and saving. **Adapter size** counts the saved safetensors file.
- **Median latency** uses 11 individual validation requests after one warm-up per method. It includes retrieval, prompt formatting, tokenisation, synchronised generation and decoding. Loading and adapter selection are excluded. Answer lengths vary. The separate throughput measurement uses batches of up to 32. For the full guide it uses up to three prompts of equal length per batch and reuses the attention keys and values of the identical token prefix. Each batch starts with a fresh copy of the prefix state, and outputs are returned in the original order. The report records the prefix length, batch limit and a check against four uncached validation predictions. Live translations and latency measurements process the entire prompt.

The generator always produces canonical targets. Exact match would be too restrictive for free-form natural translation with multiple valid answers. Results apply to this grammar, these prompts and this seed. Fixing the update count across data budgets, repeating training seeds and varying the invented vocabulary would make useful follow-up controls.
