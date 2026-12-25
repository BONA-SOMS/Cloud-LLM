# Cloud LLM ☁️

A mobile-first AI chat interface by BONA, inspired by the calm, minimal chat layout in the supplied reference.

## Current features
- Responsive chat interface with a slide-out conversation sidebar.
- Local chat history saved in this browser.
- Starter prompts and message composer.
- Model list discovery and chat requests through an OpenAI-compatible API.
- Settings for API base URL, API key, and model selection.

## Connect FreeLLMAPI
The default API base URL is:

`https://freellmapi-tk4w.onrender.com/v1`

Open **Settings** in the app, enter your API key if your FreeLLMAPI deployment requires one, select a model, and test the connection.

The app uses:
- `GET /v1/models`
- `POST /v1/chat/completions`

These are the OpenAI-compatible routes documented by the FreeLLMAPI project. Your API key is stored only in this browser's local storage. Do not enter a private key on a shared device or deploy a private key in frontend source code.

## Run
This is a static website. Open `index.html` locally or deploy the repository to a static hosting provider such as GitHub Pages or Vercel.

## Current limitations
- File uploads, image understanding, audio, and video workflows are not implemented yet.
- Chat history is browser-local; it does not sync between devices or user accounts.
- API requests are non-streaming in this first version.
- The API host must allow browser CORS requests from the deployed website.

Cloud LLM is a separate frontend project. It does not modify the FreeLLMAPI backend.
