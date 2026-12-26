# Velari Lab

Can a small language model learn a grammar rule and apply it to a new sentence? We invented **Velari**, a language with 300 words and six rules, to compare prompting, retrieval-augmented generation (RAG) and fine-tuning.

Take *“We will drink water.”* The training examples showed the models how to say *drink* (`veku`) and how to form the future tense (`-ul`), but never together. Could they combine the two and produce `Mir nali vekuul`?

[Quick start](#quick-start) · [Full guide](docs/guide.md) · [Training notebook](notebooks/01_training_lab.ipynb)

![Velari Lab compares eight methods on future-tense sentences. OLMo 2 translates “We will drink water” correctly with both LoRA and QLoRA.](docs/withheld-futures.png)

## Training on one laptop GPU

We fine-tuned **Qwen3 1.7B, SmolLM2 1.7B and OLMo 2 1B** locally on a single **NVIDIA GeForce RTX 4070 Laptop GPU with 8 GB of VRAM**.

Using **Unsloth and PyTorch**, we trained two small adapters per model on the same 1,024 English–Velari sentence pairs. Only the adapter weights changed. LoRA used a 16-bit base model and QLoRA used a compressed 4-bit copy.

The benchmark used four passes through the training data, called *epochs*. On Qwen3, QLoRA used **46% less peak GPU memory** than LoRA and took **40 seconds longer** to train.

![Qwen3 training costs. LoRA peaked at 4,275 MiB and took 148 seconds. QLoRA peaked at 2,303 MiB and took 188 seconds.](docs/training-costs.png)

We also tracked each adapter across 12 epochs, saving seven checkpoints. In that run, Qwen3 with LoRA wrote `vekaul` for *will drink* at epoch 4. By epoch 6, it got `vekuul` right.

![Qwen3 accuracy across seven checkpoints, with the corrected translation at epoch 6.](docs/checkpoint.png)

## When did a dictionary help?

Each model translated 500 sentences using eight methods, giving us **12,000 benchmark translations**. We scored 400 unseen sentences separately from 100 training examples that tested recall.

Across all three models, adding the RAG prompt helped both adapters with unfamiliar nouns and hurt accuracy on new combinations of familiar words. For OLMo 2 with QLoRA, exact matches rose from **8% to 47%** on new nouns and fell from **99% to 83%** on familiar words in new sentences.

The RAG prompt included three dictionary entries, grammar rules and six examples, so the results reflect all three together.

![OLMo 2 translates “You held the ring.” With retrieval, it uses the correct word for ring, loki, in place of rima.](docs/retrieval.png)

## Quick start

You can explore the saved translations and training curves **without a GPU**. With Node.js 24 and npm installed, run this from the repository root in Windows PowerShell.

```powershell
.\start.ps1
```

Keep the terminal open and visit [About](http://127.0.0.1:8017/#about) for a walkthrough. In [Training](http://127.0.0.1:8017/#training), select **Play checkpoints** to watch the translations change.

[Reproduce the training](docs/guide.md#reproduce-the-training) · [Experimental design](docs/method.md) · [Recorded results](results/)
