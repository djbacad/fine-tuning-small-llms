# Velari Lab

Can a small AI learn a made-up language? We created **Velari** with 300 words and six grammar rules to find out.

We tested Qwen3, SmolLM2 and OLMo 2 on 500 sentences using eight methods, including prompting, dictionary lookup (RAG) and fine-tuning (LoRA and QLoRA).

With OLMo 2 and QLoRA, adding the RAG prompt raised exact matches on unfamiliar nouns from **8% to 47%**. On new sentences with familiar words, accuracy fell from **99% to 83%**.

## Quick start

With Node.js 24 and npm installed, run this from the repository root in Windows PowerShell.

```powershell
.\start.ps1
```

Open [Velari Lab](http://127.0.0.1:8017/#about). A fresh checkout uses saved results and needs no GPU.

[Benchmark preview](docs/benchmark.png) · [Full guide](docs/guide.md) · [Training notebook](notebooks/01_training_lab.ipynb)
