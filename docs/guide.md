# Velari Lab guide

Three small language models learn the same 300-word language on one laptop GPU. Compare **fine-tuning, retrieval and prompting** on 500 English sentences with one correct Velari translation each.

| Model | Team | Recorded results |
|---|---|---|
| [Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B/tree/70d244cc86ccca08cf5af4e1e306ecf908b1ad5e) | Alibaba | [Qwen report](../results/qwen.json) |
| [SmolLM2 1.7B Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-1.7B-Instruct/tree/31b70e2e869a7173562077fd711b654946d38674) | Hugging Face | [SmolLM2 report](../results/smol.json) |
| [OLMo 2 1B Instruct](https://huggingface.co/allenai/OLMo-2-0425-1B-Instruct/tree/48d788eca847d4d7548f375ad03d3c9312f6139e) | Ai2 | [OLMo report](../results/olmo.json) |

Every model sees *I drink water* → **Ka nali veku** and *We will see the flower* → **Mir mera taviul**. Training never shows *drink* in the future tense. Can the model put the pieces together and translate *We will drink water* as **Mir nali vekuul**?

![Velari Lab shows separate method and model selectors under the English input](translator.png)

## Launch Velari Lab

From the repository root in PowerShell, with Node.js 24 and npm available, run

```powershell
.\start.ps1
```

Keep the terminal open and visit [Velari Lab on localhost](http://127.0.0.1:8017) once the server starts. Press Ctrl+C to stop. Use `.\start.ps1 -Port 8018` if port 8017 is busy.

A fresh checkout opens the saved results. Use `.\start.ps1 -Recorded` for the same experience without loading any weights. On other platforms, run `npm ci --ignore-scripts`, `npm run build` and `npm run preview` inside `frontend/`.

New to the experiment? Open [About](http://127.0.0.1:8017/#about) in the sidebar. Change the tense of “We will drink water” and see how the words move in Velari. Then fix a missing ending to see why a translation can pass vocabulary and fail exact match.

### Start with the findings

Open [Results & Conclusion](http://127.0.0.1:8017/#results) for the main findings across all three models. Select a task to inspect its highest score in Benchmark. In **When did a lookup help?**, choose a model and adapter to see the same sentence with and without retrieval. Try **New nouns**, then **New sentences**. The arrows cycle through cases where one reply was correct and the other was wrong.

![Velari Lab summarises four benchmark tasks and compares replies to the same sentence with and without retrieval](results.png)

**Export CSV** on this page includes exact match scores for all three models, eight methods and four held-out groups. For checkpoint scores and learning curves, use **Training → Epoch analysis**.

### Try the experiment

1. In **Translator**, choose a method and a model below the text box. Pick *I like pizza.* to see a recorded answer. The reference is **Ka piza dela**.
2. Open **[Compare models](models.png)** below the answer. The English sentence and method stay the same across all three models. **Compare all methods** holds the model fixed and shows eight approaches. **Retrieved words** shows the three dictionary entries used by RAG.
3. Open **Language** at the top right for the [language guide](language.png). Search either language, or switch to **Grammar** for rules and examples. Close with **×** or **Esc** to keep your draft. **Try in chat** copies an example into the input for editing.
4. In **Benchmark**, choose a **Model**, an **Eval Group** (which sentences to test) and an **Eval Metric** (how to grade them). Try *New nouns* with *Vocabulary*, then switch to *Exact match* to see how often the whole translation was right. **Export CSV** includes all three models.
5. In **Training → Epoch analysis**, press **Play checkpoints** to watch one English sentence go through seven stages of training. **Next sentence with a change** finds an example where a model switches between right and wrong. Compare the curves with **Training replay** or **New nouns**. Choose **4-epoch benchmark** to see GPU memory, training time, adapter sizes, prompts and outputs for the main experiment.

### Make a new sentence

Live mode requires local weights and two trained adapters for the chosen model. The launcher detects ready models separately. Type or tap suggested words, then press Enter or the arrow to run the eight methods. Only one model stays in GPU memory. Switching models takes a little longer on the next request. To run the same sentence through another model, use **Translate** in **Compare models**.

The grammar supports **738,624 sentences** using four subjects, 32 verbs and 264 nouns. Try *They saw the children.* or *Did we not buy the tomatoes?* Count nouns take *the*. Use mass nouns such as *water* or *pizza* without an article. The verb *drink* accepts 12 beverages. The language deliberately has limits, and the word picker helps you stay within them.

Chats last for the browser tab session. Each answer records its model and method. Earlier messages never enter a new prompt. **Browse examples** searches all 500 test cases and works offline.

## Four-epoch benchmark

![Benchmark comparing three models on the same sentences](benchmark.png)

Each model used its own LoRA and QLoRA adapters trained on the same 1,024 examples for four epochs. With 100 examples per group, every percentage point in exact match represents one sentence. The first four groups are held out. Replay uses training examples.

**The smaller OLMo 2 model led on several tests.** With QLoRA it matched 99 of 100 new sentences using familiar words. SmolLM2 and Qwen3 scored 93 and 96. On withheld futures, OLMo 2 and SmolLM2 with LoRA were only one answer apart.

| Model | Method | Withheld futures | Stacked rules | New sentences | New nouns | Replay | Median ms |
|---|---|---:|---:|---:|---:|---:|---:|
| Qwen3 1.7B | LoRA | 72 | 95 | 97 | 7 | 100 | 642.3 |
| Qwen3 1.7B | QLoRA | 73 | 92 | 96 | 7 | 99 | 654 |
| Qwen3 1.7B | LoRA + RAG | 67 | 50 | 68 | 41 | 71 | 715.7 |
| Qwen3 1.7B | QLoRA + RAG | 34 | 49 | 57 | 44 | 55 | 649.5 |
| SmolLM2 1.7B | LoRA | 82 | 94 | 96 | 2 | 99 | 338.3 |
| SmolLM2 1.7B | QLoRA | 77 | 92 | 93 | 3 | 99 | 347 |
| SmolLM2 1.7B | LoRA + RAG | 28 | 38 | 53 | 35 | 54 | 356.9 |
| SmolLM2 1.7B | QLoRA + RAG | 13 | 60 | 57 | 44 | 63 | 358.2 |
| OLMo 2 1B | LoRA | 83 | 96 | 98 | 7 | 100 | 260.5 |
| OLMo 2 1B | QLoRA | 82 | 96 | 99 | 8 | 100 | 250.5 |
| OLMo 2 1B | LoRA + RAG | 67 | 79 | 88 | 44 | 89 | 265 |
| OLMo 2 1B | QLoRA + RAG | 52 | 84 | 83 | 47 | 87 | 264 |

**Access to the dictionary helped with unfamiliar nouns.** With OLMo 2, adding the RAG prompt to QLoRA raised new-noun accuracy from 8% to 47%. The same change lowered accuracy on familiar words in new combinations from 99% to 83%. The RAG prompt also adds rules and six examples. The adapters trained on shorter instructions.

**Retrieval found all three relevant words in every test.** Using those words correctly was harder. Without adapters, every method scored at most 2% exact match in each held-out group. See the app for all eight methods, including the untuned, few-shot, full-guide and retrieval baselines. Times above are medians for warmed, single-method requests. Loading a model and running an eight-method chat takes longer.

### Training on the RTX 4070 Laptop GPU

| Model | LoRA peak MiB | QLoRA peak MiB | LoRA seconds | QLoRA seconds |
|---|---:|---:|---:|---:|
| Qwen3 1.7B | 4274.8 | 2303.1 | 147.91 | 188.23 |
| SmolLM2 1.7B | 4442 | 2215.4 | 129.13 | 148.51 |
| OLMo 2 1B | 3582.4 | 4115.7 | 92.54 | 66.96 |

QLoRA used less peak GPU memory for Qwen3 and SmolLM2. For OLMo 2, peak allocation increased by 533.3 MiB. The same 4-bit training recipe can have different memory costs across architectures. Times include first-use kernel compilation inside the training loop.

Results apply to this grammar, these prompts and one training seed. The two 1.7B models are similar in size. Model architecture, tokenization and pretraining also vary. Use each test group to answer a specific question. An overall score that mixed training replay with unfamiliar vocabulary would hide these differences.

See the [experimental design](method.md) for the controls and the [original Qwen experiment](original.md) for the separate 46-word benchmark and training-size study.

## What happens if we keep training?

**Training → Epoch analysis** follows each model and adapter through 12 epochs. Each model sees the same 1,024 sentences once per pass. We saved weights at epochs 1, 2, 4, 6, 8, 10 and 12. Every checkpoint translated the same 500 benchmark sentences and 128 validation sentences, giving **26,376 recorded answers**.

![Training curves, individual translations and six comparisons in Velari Lab](epochs.png)

The table compares the same 100 **withheld futures** at two points within each longer run. The validation column gives the saved epoch with the lowest loss on the separate validation examples. Extra time covers training from the end of epoch 4 through epoch 12.

| Model | Adapter | Epoch 4 | Epoch 12 | Fixed | New errors | Validation pick | Extra time |
|---|---|---:|---:|---:|---:|---:|---:|
| Qwen3 1.7B | LoRA | 71% | 82% | 18 | 7 | 8 | 180.1 s |
| Qwen3 1.7B | QLoRA | 71% | 67% | 2 | 6 | 6 | 192.2 s |
| SmolLM2 1.7B | LoRA | 77% | 91% | 14 | 0 | 12 | 158.1 s |
| SmolLM2 1.7B | QLoRA | 88% | 87% | 0 | 1 | 10 | 179.2 s |
| OLMo 2 1B | LoRA | 96% | 96% | 4 | 4 | 6 | 95.5 s |
| OLMo 2 1B | QLoRA | 86% | 80% | 7 | 13 | 12 | 134.8 s |

**More practice helped some skills and hurt others.** Qwen3 with LoRA improved by 11 points on withheld futures. Its first answer to *We will drink water* at epoch 4 ended in *vekaul*. By epoch 6 it produced the correct *vekuul*. Qwen3 with QLoRA dropped four points on withheld futures while improving ten points on new sentences with familiar patterns.

**Identical scores can hide different mistakes.** OLMo 2 with LoRA got 96 right at both epochs. It fixed four answers and introduced four new errors. Select **4 fixed** or **4 new errors** in the app to compare [the replies side by side](epoch-changes.png).

The experiment uses two learning-rate schedules starting from the same base models. The benchmark uses 256 updates and epoch analysis uses 768. This means their epoch-4 checkpoints can produce different answers. The [experimental design](method.md#epoch-analysis) explains how to interpret the curves, including possible overfitting. Download all metrics as CSV in Training or inspect the raw [Qwen3](../results/epochs/qwen.json), [SmolLM2](../results/epochs/smol.json) and [OLMo 2](../results/epochs/olmo.json) reports.

## Reproduce the training

The recorded setup uses Windows x64, an NVIDIA RTX 4070 Laptop GPU with 8 GB of VRAM, PowerShell and `uv`. Stop any running live viewer before training. From the repository root, run

```powershell
.\scripts\setup.ps1
.\backend\.venv\Scripts\python.exe backend\dataset.py
.\scripts\benchmark.ps1
.\start.ps1
```

The dataset export is optional. [Unsloth](https://unsloth.ai/docs/get-started/install) loads each checkpoint for training. The benchmark script trains LoRA and QLoRA in separate processes, then writes the eight-method report. A full run replaces the local adapters and reports. Choose `-Model qwen`, `-Model smol` or `-Model olmo` on setup and benchmark to work with one model. Add `-EvaluateOnly` to benchmark to reuse existing adapters. Use `-Run` with a separate name for experiments that change the training data.

### Reproduce the training curves

After setup, run the 12-epoch schedule and rebuild the viewer.

```powershell
.\scripts\epochs.ps1
.\start.ps1
```

The script trains both adapters for each model, saves weights in `artifacts/epochs/` and writes the three public reports to [results/epochs](../results/epochs/). It leaves the four-epoch adapters in place. Use `.\scripts\epochs.ps1 -Model olmo` for one model or add `-EvaluateOnly` to score existing checkpoints. The launcher rebuilds the viewer with the new reports. The recorded viewer needs only the JSON reports.

### Other experiments

The optional `.\scripts\study.ps1 -Model qwen` trains two smaller adapters and evaluates both data budgets on all 20,928 withheld futures in the current grammar. The Training page labels the earlier 46-word study separately when a new study is unavailable.

If you change [the vocabulary](../backend/velari/vocabulary.py) or grammar, run `.\backend\.venv\Scripts\python.exe backend\word_choices.py` to refresh the English suggestions and regenerate the benchmark and epoch reports for all three models before rebuilding the viewer.

The setup keeps the Python environment in `backend/.venv`, downloaded Python and weights in `.cache`, and generated adapters and exports in `artifacts`. The local environment uses a startup hook to route caches inside the checkout and disable Hugging Face network access during training. The download script verifies the pinned files explicitly. Deleting `.cache/py` will break a virtual environment using its interpreter. No OpenAI key or hosted inference is used.

## Learn from the run

Open [the training notebook](../notebooks/01_training_lab.ipynb) with the project interpreter. It shows the training split, token labels, a miniature trainable LoRA layer, the saved adapter tensors and their errors. Sections 8 and 9 walk through choosing a checkpoint from validation loss and measuring the effect of extra epochs. [Experimental design](method.md) explains the controls and measurements.

| File | Purpose |
|---|---|
| [Language engine](../backend/velari/language.py) | Generate sentences, hold out combinations and score outputs |
| [Prompts and retrieval](../backend/velari/prompts.py) | Inspect exactly what each system sees |
| [Training](../backend/train.py) | Train adapters with Unsloth and an explicit PyTorch loop |
| [Evaluation](../backend/evaluate.py) | Time inference and record predictions |
| [Epoch study](../backend/epochs.py) | Check the training settings and score each saved checkpoint |
| [Follow-up](../backend/futures.py) | Enumerate all eligible future-tense cases |

## Verify

```powershell
.\backend\.venv\Scripts\python.exe -m unittest discover -s backend\tests -v
```

The tests check grammatical uniqueness, split isolation, retrieval, prompt masking, model switching and the published scores. For browser checks, start the viewer, then run `node check.mjs` from `frontend/` in a second terminal with Microsoft Edge installed. Live requests use recorded responses during these checks by default. Set `$env:LIVE_CHECK = '1'` to test the GPU across all three models.
