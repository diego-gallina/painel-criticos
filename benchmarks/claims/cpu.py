"""CPU inference on the answer-free export. No training, remote code or API keys."""
import argparse
import json
import os
import platform
from pathlib import Path
import time

import torch
import transformers
from huggingface_hub import HfApi
from transformers import AutoModelForCausalLM, AutoTokenizer

parser = argparse.ArgumentParser()
parser.add_argument("directory", type=Path)
parser.add_argument("index", type=int, choices=[0, 1])
parser.add_argument("--revision", help="Exact Hugging Face revision for a replay")
args = parser.parse_args()
inputs = json.loads((args.directory / "prompts.json").read_text())
model = inputs["models"][args.index]
revision = args.revision or HfApi().model_info(model).sha
threads = min(4, os.cpu_count() or 1)
torch.set_num_threads(threads)
torch.manual_seed(42)
tok = AutoTokenizer.from_pretrained(model, revision=revision, padding_side="left", trust_remote_code=False)
net = AutoModelForCausalLM.from_pretrained(model, revision=revision, use_safetensors=True,
                                          trust_remote_code=False, torch_dtype=torch.float32).eval()
letters = [tok.encode(k, add_special_tokens=False) for k in "ABC"]
assert all(len(k) == 1 for k in letters)
indices = [k[0] for k in letters]
meta = dict(model=model, revision=revision, spec=inputs["spec"], environment=dict(
    transformers=transformers.__version__, torch=str(torch.__version__), python=platform.python_version(),
    threads=threads, dtype="float32", device="cpu", maxNewTokens=64, sampling=False, seed=42))
print("CPU_META", json.dumps(meta), flush=True)
records = []


def encode(strings):
    chats = [tok.apply_chat_template([{"role": "user", "content": s}], tokenize=False,
                                     add_generation_prompt=True) for s in strings]
    return tok(chats, add_special_tokens=False, return_tensors="pt", padding=True)


with torch.inference_mode():
    for doc in inputs["documents"]:
        start = time.monotonic()
        questions = doc["tasks"]
        batch = encode([item["selection"] for item in questions])
        scores = net(**batch, use_cache=False, logits_to_keep=1).logits[:, -1, indices]
        selected = scores.argmax(dim=1).tolist()
        evidence = encode([q["quotes"][a] for q, a in zip(questions, selected)])
        generated = net.generate(**evidence, max_new_tokens=64, do_sample=False,
                                 pad_token_id=tok.pad_token_id, use_cache=True)
        outputs = []
        for q, abc, tokens in zip(questions, scores.tolist(), generated[:, evidence.input_ids.shape[1]:]):
            outputs.append(dict(id=q["id"], abc=abc, text=tok.decode(tokens, skip_special_tokens=True),
                                tokens=tokens.tolist()))
        rec = dict(model=model, id=doc["id"], locale=doc["locale"], promptHash=doc["promptHash"],
                   outputs=outputs, ms=round((time.monotonic() - start) * 1000))
        records.append(rec)
        print("CPU_RECORD", json.dumps(rec, ensure_ascii=True), flush=True)
target = args.directory / f"model-{args.index}.json"
with target.open("x", encoding="utf-8") as out:
    json.dump(dict(meta, records=records), out, ensure_ascii=False, indent=2)
