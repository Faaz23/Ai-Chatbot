# StudyCompass AI

A local-first research and planning workspace for students exploring study in Germany. Modernized from the original Study Abroad Chatbot; the original interface is preserved on the `main` branch, with this implementation on `studycompass-development`.

## What works

- **Research assistant:** retrieve relevant notes from a small curated official-source library and uploaded documents. Optional local Ollama chat and semantic retrieval. If Ollama is unavailable, the app explicitly returns source notes rather than pretending to generate an AI answer. Basic greetings and thanks receive built-in conversational replies even when no model is connected.
- **PDF library:** extract text in page-aware overlapping chunks and show the source/page in chat; upload up to 5 text-based PDFs (5 MB and 30 pages each, 100 chunks total). No OCR support. Raw PDFs are not retained, but extracted text and chat history are stored locally.
- **University finder:** search and compare the included programme records for Rostock, Bonn and Hamburg; follow official links or the DAAD directory for the broader catalogue. This is a curated sample, not a live admissions feed.
- **Application tracker:** save, edit, remove and track programmes, notes, deadlines and application status. Dates are user-supplied, not inferred or automatically checked.
- **Budget planner:** edit illustrative monthly and semester costs. No visa or financial eligibility calculations.
- **Workspace:** persistent SQLite conversation, uploaded text and application records; opaque HTTP-only browser workspace cookie; dark mode and English/German core navigation. Some programme data, form labels and source extracts remain English.
- **API reference:** automatically generated interactive FastAPI documentation at `/docs` and OpenAPI JSON at `/openapi.json`.

## Run locally (Windows)

Prerequisites: Git, Node.js 22.13+ (24 recommended), Python 3.12+, optional Ollama.

```powershell
cd $HOME
git clone -b studycompass-development https://github.com/Faaz23/Ai-Chatbot.git StudyCompass-Dev
cd StudyCompass-Dev
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Activate the environment for this PowerShell session, then start:

```powershell
.\.venv\Scripts\Activate.ps1
npm.cmd run start
```

If PowerShell disallows activation, do not change global execution policy: run `npm.cmd run build` then `.\.venv\Scripts\python.exe -m uvicorn backend.app:app --host 127.0.0.1 --port 8000`.

Open **http://localhost:8000**. Source notes, the catalogue, PDF search and tracker work without any model or paid API.

On Linux/macOS, use `python3 -m venv .venv`, `source .venv/bin/activate`, and `npm ci` / `npm run start`.

## Optional local AI

Install and start Ollama on your machine, then download both models:

```powershell
ollama pull llama3.2
ollama pull nomic-embed-text
```

If Ollama is not already running, start it with `ollama serve` in another terminal. Keep it running and refresh the model connection in StudyCompass. Default model names can be overridden with `OLLAMA_CHAT_MODEL`, `OLLAMA_EMBED_MODEL`; `OLLAMA_URL` defaults to `http://127.0.0.1:11434`. Use a trusted local endpoint only. No API keys required.

The server retrieves relevant chunks using cosine similarity over Ollama embeddings when available, otherwise weighted keyword retrieval. It sends selected snippets and a limited conversation history to the local chat model. Sources are displayed separately from the generated answer; generation can still make mistakes. If the chat model fails, source-only mode is explicit. Uploaded content is untrusted evidence, not instructions. Source notes are not a substitute for checking official admissions information.

## Architecture

```mermaid
flowchart LR
  Browser[React + TypeScript UI] --> API[Python / FastAPI]
  API --> SQLite[(SQLite local workspace)]
  API --> Catalog[Curated official source notes]
  API --> PDF[pypdf extraction and chunking]
  API --> Retrieval[Keyword / cosine retrieval]
  Retrieval --> Ollama[Optional Ollama embeddings and chat]
```

The Next.js App Router statically exports the frontend; FastAPI serves it and handles all APIs on the same origin. Tailwind CSS and custom styles adapt the original Study Abroad Chatbot's purple header, centered window, 20px grid chat background, message bubbles and light/dark palette. The window is wider to accommodate source citations; other tools are simple tabs in the same frame. There is no separate frontend dev server during the normal startup.

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Next.js, Tailwind CSS |
| Backend | Python, FastAPI, Pydantic, HTTPX |
| AI | Ollama, llama3.2, nomic-embed-text, retrieval-augmented generation |
| Documents | pypdf, page-aware chunking, cosine similarity, keyword search |
| Storage | SQLite |
| Testing and delivery | unittest, Playwright, GitHub Actions, Docker |

The current implementation uses direct Ollama HTTP calls and SQLite instead of LangChain, PostgreSQL and pgvector. This avoids unnecessary services for the first local release; those technologies are possible future improvements, not implemented claims.

## Tests

```bash
npm ci
python -m pip install -r requirements.txt
npm test
npm run build
npm run typecheck
npx playwright install chromium
npm run test:e2e
```

Backend tests include actual PDF extraction, document and tracker isolation, retrieval, model error fallback and mocked Ollama embeddings/chat. Browser tests cover chat, filtering, comparison, tracking, theme and language. Actual model generation depends on your local Ollama installation and is not included in CI.

## Docker (optional)

```bash
docker build -t studycompass .
docker run --rm -p 127.0.0.1:8000:8000 -v studycompass-data:/app/.studycompass studycompass
```

Container starts in source-only mode unless a reachable trusted Ollama service is configured. The volume persists workspace data.

## Sources and limitations

The starter source notes and programme links were checked against [DAAD](https://www.daad.de/en/studying-in-germany/universities/all-degree-programmes/), [uni-assist](https://www.uni-assist.de/en/how-to-apply/apply-online/uploading-documents/), [Rostock](https://www.uni-rostock.de/computer-science-international-master/), [Bonn](https://www.uni-bonn.de/en/studying/degree-programs/degree-programs-a-z/computer-science-msc), and [Hamburg](https://www.inf.uni-hamburg.de/en/studies/master/ias/). The catalogue is intentionally small, and no changing fees or deadlines are hard-coded. Verify all admissions decisions directly with the institutions.

This is a local portfolio demo, **not an admissions, immigration or financial advice service**. Do not upload real passports, transcripts, financial records or other private documents. Workspace cookies provide browser-level separation, not identity authentication or a production access-control system. Removing a PDF removes its extracted text and conversation history (which may contain excerpts). SQLite is unencrypted. Run on loopback; a public deployment would need real authentication, quotas, document security and deletion policies, monitoring, HTTPS and a production database. No public deployment has been performed.
