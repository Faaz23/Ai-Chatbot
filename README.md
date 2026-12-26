# StudyCompass AI — study abroad research assistant

**[Explore the current StudyCompass implementation](https://github.com/Faaz23/Ai-Chatbot/tree/studycompass-development)** · [Setup and architecture](https://github.com/Faaz23/Ai-Chatbot/blob/studycompass-development/README.md)

StudyCompass is a local-first research and planning application for students exploring study in Germany.

| Feature | Implementation |
| --- | --- |
| AI assistant | Local Ollama chat, document retrieval and source references |
| Document library | Page-aware PDF text extraction and search |
| Planning | Curated university catalogue, application tracker and budget planner |
| Engineering | React, Next.js, TypeScript, Python, FastAPI, SQLite, Docker and automated tests |

The upgraded branch includes installation instructions, architecture, tests and API documentation. The original HTML/JavaScript experiment remains on this branch as a learning milestone.

The application uses a curated sample catalogue, not a live admissions feed. AI responses can contain errors; verify admissions information with official sources.

## Original implementation


An early experiment in integrating a browser-based chat interface with a locally running language model.

## Features

- Chat interface built with HTML, CSS and JavaScript
- User/assistant message rendering and theme toggle
- Request format designed around Ollama and Llama 3.2

## Technology

JavaScript · HTML · CSS · Ollama · Llama 3.2

## Project status

This is an experimental frontend, not a fully configured hosted chatbot. The endpoint in `main.js` needs correction to match a running Ollama service and its browser-origin configuration before chat requests can work. Do not send sensitive information.


## Explore the source

Open `index.html` through a local static development server to view the interface. Chat functionality requires the local model and an appropriate endpoint configuration. This older project is retained as a learning milestone.
