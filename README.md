# AI Chatbot | Local LLM interface

An early experiment in integrating a browser-based chat interface with a locally running language model.

## Features

- Chat interface built with HTML, CSS and JavaScript
- User/assistant message rendering, dark-mode control and conversation reset
- Request format designed around Ollama and Llama 3.2

## Technology

JavaScript · HTML · CSS · Ollama · Llama 3.2

## Project status

This is an experimental frontend, not a fully configured hosted chatbot. The endpoint in `main.js` needs correction to match a running Ollama service and its browser-origin configuration before chat requests can work. Do not send sensitive information.

The maintained implementation is part of **[TeleMed's React version](https://github.com/Faaz23/TeleMed/tree/react-development)**, with a Node.js proxy, input validation, clear error handling and a single-command local startup.

## Explore the source

Open `index.html` through a local static development server to view the interface. Chat functionality requires the local model and an appropriate endpoint configuration. This older project is retained as a learning milestone.
