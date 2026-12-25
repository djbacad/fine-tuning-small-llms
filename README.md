# Velari Lab · Can a small model learn an invented grammar?

A laptop experiment with [Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B/tree/70d244cc86ccca08cf5af4e1e306ecf908b1ad5e), [Unsloth Core](https://unsloth.ai/docs/get-started/install), LoRA, QLoRA and retrieval.

The model sees *I drink water* → **Ka nali veku** and *We will see the flower* → **Mir mera taviul**. It never sees *drink* in the future tense. Can it translate *We will drink water*?

The reference is **Mir nali vekuul**. LoRA got this example right. QLoRA wrote **Mir nali vekur**, yet scored higher across the entire test. A convincing demo sentence can be misleading.

![Velari Lab opens on the Translator with three saved examples and a link to the language guide](docs/translator.png)

## Launch Velari Lab

From the repository root in PowerShell, with Node.js 24 and npm available, run

```powershell
.\start.ps1
```

Keep the terminal open and visit [Velari Lab on localhost](http://127.0.0.1:8017) once the server starts. Press Ctrl+C to stop. Use `.\start.ps1 -Port 8018` if port 8017 is busy.

The launcher enables live translations when the project Python environment and both trained adapters are present. A fresh checkout opens the saved results. Use `.\start.ps1 -Recorded` to browse the saved results without a GPU. On other platforms, run `npm ci --ignore-scripts`, `npm run build` and `npm run preview` inside `frontend/`.

### Try a translation

1. **Translator** opens first. Pick *We will drink water.* for an instant saved result. In live mode you can also build a new sentence using subjects, verbs and nouns from the **46-word dictionary**. Type or tap the suggested words. After *I drink*, for example, the only choices are *water*, *tea*, *milk*, *juice* and *coffee*. When you see **Ready to translate**, press Enter or the arrow to run all eight methods locally. The method menu chooses which answer appears first.
2. Expand **Compare all methods** to see how each prediction compares with the correct translation. Open **Retrieved words** to see the three dictionary entries used by RAG.
3. Open **Language** in the upper right for a [side-by-side guide](docs/language.png). Search all 46 words in **Dictionary** or switch to **Grammar** for six rules and examples. **Try in chat** puts the example in the input for you to edit before sending. On smaller screens the guide slides over the page. Close it with **×** or **Esc** to return to your draft.

**Browse examples** searches all 500 saved translations. **New chat** starts a fresh thread. Recent chats stay in the current browser tab for the session. Each sentence is translated independently so earlier messages never change the comparison.

In the sidebar, **Benchmark** compares eight methods across five groups. Switch between exact match and six diagnostic metrics, export a CSV, or open a case in the translator. **Training** compares GPU memory, training time, loss and two training set sizes. It also shows the first prompt and recorded response for each method.

## What happened?

![Benchmark showing exact matches on withheld futures and two model predictions](docs/benchmark.png)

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

## Reproduce the training

The tested setup uses Windows x64, an NVIDIA GPU with 8 GB of VRAM, a compatible driver, PowerShell and `uv`. The setup script requests managed CPython 3.12 for a new environment. The recorded run used 3.12.11, PyTorch 2.10.0+cu128 and Unsloth 2026.12.16. Use a fresh checkout for a clean reproduction.

```powershell
.\scripts\setup.ps1
.\backend\.venv\Scripts\python.exe backend\dataset.py
.\scripts\benchmark.ps1
.\scripts\study.ps1
.\scripts\view.ps1 -Live
```

The dataset export is optional. Training generates the same examples in memory. Running the benchmark again replaces the local main adapters and report. The study trains the smaller pair and refreshes the two exhaustive reports. Stop the viewer with Ctrl+C before starting another run on the same GPU. To evaluate existing adapters, run `.\scripts\benchmark.ps1 -EvaluateOnly`.

The live viewer binds to loopback. Its first translation loads the model on the GPU. Use a sentence supported by the grammar, such as *They will not see the stars.* Only validated English enters the prompt. Python computes the reference separately. Batch size and numerical precision can cause individual live predictions to differ from the recorded batch.

The chat checks each word locally before sending a sentence. Its next-word suggestions cover all 27,696 valid sentences, including combinations never used for training. If you change the English grammar, run `.\backend\.venv\Scripts\python.exe backend\word_choices.py` to refresh `frontend/src/wordChoices.json` before rebuilding the viewer.

The setup keeps the Python environment in `backend/.venv`, downloaded Python and weights in `.cache`, and generated adapters and exports in `artifacts`. The local environment uses a startup hook to route caches inside the checkout and disable Hugging Face network access during training. The download script verifies the pinned files explicitly. Deleting `.cache/py` will break a virtual environment using its interpreter. No OpenAI key or hosted inference is used.

## Learn from the run

Open [the training notebook](notebooks/01_training_lab.ipynb) with the project interpreter. It shows the training split, token labels, a miniature trainable LoRA layer, the saved adapter tensors and their errors. [Experimental design](docs/method.md) explains the controls and measurements.

| File | Purpose |
|---|---|
| [Language engine](backend/velari/language.py) | Generate sentences, hold out combinations and score outputs |
| [Prompts and retrieval](backend/velari/prompts.py) | Inspect exactly what each system sees |
| [Training](backend/train.py) | Train adapters with Unsloth and an explicit PyTorch loop |
| [Evaluation](backend/evaluate.py) | Time inference and record predictions |
| [Follow-up](backend/futures.py) | Enumerate all eligible future-tense cases |
| [Recorded benchmark](results/main.json) | Inspect all 4,000 predictions, prompts, versions and measurements |
| [256-pair results](results/futures-small.json) and [1,024-pair results](results/futures-main.json) | Inspect 8,000 follow-up predictions in generator order |

## Verify

```powershell
.\backend\.venv\Scripts\python.exe -m unittest discover -s backend\tests -v
```

The tests check grammatical uniqueness, split isolation, retrieval, prompt masking, API validation and the published scores. For browser checks, start the viewer, then run `node check.mjs` from `frontend/` in a second terminal with Microsoft Edge installed. The checks cover chat history, example search, comparisons, navigation, exports and both desktop and mobile layouts. They use a recorded response for successful live requests by default. Set `$env:LIVE_CHECK = '1'` before running the check against a live server to generate two translations on the GPU.
