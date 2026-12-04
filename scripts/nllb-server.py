"""
NLLB-200, behind a tiny HTTP service.

WHY A SEPARATE PROCESS. The model is PyTorch and this application is Node.
Loading 600M parameters takes twenty seconds and two gigabytes, so it is
loaded ONCE here rather than per request, and the application talks to it
over HTTP. That also means it can be moved to a machine with a GPU later
without a line of the application changing.

WHY NLLB AT ALL. It is free, the weights are published, it covers 200
languages including Nepali, and nothing leaves the machine — which matters
when the text being translated is unpublished gallery copy.

WHAT IT IS NOT. It is a drafting tool. Its output goes into the translation
queue for a person to correct, and never straight onto the site: see
src/lib/translations/machine.ts and proposal section 6.4.

    pip install fastapi uvicorn transformers torch sentencepiece
    python scripts/nllb-server.py

Then set NLLB_ENDPOINT=http://127.0.0.1:8088 in .env.local.

The distilled 600M model runs on a CPU at a few seconds per paragraph.
NLLB_MODEL can point at facebook/nllb-200-distilled-1.3B for better output
if there is a GPU to put it on.
"""

import os

from fastapi import FastAPI
from pydantic import BaseModel
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
import uvicorn

MODEL = os.environ.get("NLLB_MODEL", "facebook/nllb-200-distilled-600M")
PORT = int(os.environ.get("NLLB_PORT", "8088"))

print(f"Loading {MODEL} — this takes a while the first time.")
tokenizer = AutoTokenizer.from_pretrained(MODEL)
model = AutoModelForSeq2SeqLM.from_pretrained(MODEL)
print("Ready.")

app = FastAPI()


class Request(BaseModel):
    text: str
    # NLLB's own codes, which carry the script as well as the language.
    # "npi_Deva", not "ne" — the same language can be written in more than
    # one script and the model will give you whichever you ask for.
    source: str = "eng_Latn"
    target: str = "npi_Deva"


@app.post("/translate")
def translate(request: Request) -> dict[str, str]:
    tokenizer.src_lang = request.source

    # Paragraph by paragraph. The model has a token limit and, more to the
    # point, it translates a long passage as one run-on sentence; keeping
    # the paragraphs apart keeps the shape of the original.
    out = []
    for paragraph in request.text.split("\n\n"):
        stripped = paragraph.strip()
        if not stripped:
            continue

        encoded = tokenizer(stripped, return_tensors="pt", truncation=True, max_length=512)
        generated = model.generate(
            **encoded,
            forced_bos_token_id=tokenizer.convert_tokens_to_ids(request.target),
            max_length=512,
            num_beams=4,
        )
        out.append(tokenizer.batch_decode(generated, skip_special_tokens=True)[0])

    return {"translation": "\n\n".join(out)}


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "model": MODEL}


if __name__ == "__main__":
    # Bound to localhost deliberately: this service has no authentication
    # and no rate limiting, and it is not meant to face a network.
    uvicorn.run(app, host="127.0.0.1", port=PORT)
