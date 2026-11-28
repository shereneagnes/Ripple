# RIPPLE

**One decision. Infinite consequences.**

RIPPLE is a thinking tool that shows how one decision can set off a chain reaction. Pick a built-in scenario or describe your own situation, then explore its immediate, secondary and longer-term consequences as an interactive graph. Google Gemini powers the AI features.

> Every outcome in RIPPLE is a hypothetical possibility, not a prediction or verified forecast.

## Screenshots
<img width="1002" height="621" alt="image" src="https://github.com/user-attachments/assets/2431373c-6b8e-4697-86a1-4f5bc79e2290" />

### Home
<img width="1428" height="898" alt="image" src="https://github.com/user-attachments/assets/3346c8f1-5bcf-410b-b982-8c881a8f42ce" />



### Playground
The consequence graph for a scenario, with futures, stakeholder filters and a time filter.



<img width="1432" height="890" alt="image" src="https://github.com/user-attachments/assets/f2c2d06d-d088-48ae-944c-c1d5cb5861e2" />

### Node details
Select a consequence to inspect, edit and annotate it.

<img width="1437" height="895" alt="image" src="https://github.com/user-attachments/assets/d7889891-0ef6-4ccb-9b67-31af82f31689" />

### Parallel futures
<img width="1431" height="896" alt="image" src="https://github.com/user-attachments/assets/81afe1fb-9bab-474d-a06a-173d2167be81" />


### Report
<img width="1436" height="890" alt="image" src="https://github.com/user-attachments/assets/2697b681-1d70-42a6-86e4-3aaeff709008" />


## Features

- **Consequence graph:** pan, zoom, expand and collapse branches; edit, add or delete nodes; undo and redo
- **Six built-in scenarios:** The Cancelled Festival, The Four-Day Work Week, The Plastic Ban, The AI Classroom, Free Public Transport and The Campus Phone Ban
- **Parallel futures:** compare up to three futures side by side
- **Filters:** focus on particular stakeholders or a time horizon
- **Impact explorer:** illustrative scores by dimension, stakeholder, timeline and uncertainty
- **Your own scenarios:** describe a situation for Gemini, or fill in the form and use the local rule-based engine
- **Reports and export:** save as PDF, export the graph as PNG or the scenario as JSON
- **Presentation and demo modes:** walk through a scenario step by step

### AI features (need a Gemini key)

- Turn an informal description into a structured scenario
- Expand a consequence, find overlooked effects or explore another path
- Explain, challenge or suggest ways to prevent an outcome
- Generate alternative futures, impact analysis and written reports
- Chat with **Ask RIPPLE AI** about the active scenario

AI-generated graphs pass a local quality check that flags vague, repetitive or unrelated nodes, asks Gemini for one repair, and removes nodes that are still flagged.

## Tech Stack

| Part | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript, SVG |
| Backend | Node.js, Express |
| AI | Google Gemini via `@google/genai` |
| Configuration | `dotenv` |
| Storage | Browser `localStorage` |

## Getting Started (Windows)

### Prerequisites

- [Node.js](https://nodejs.org) (LTS version)
- A Gemini API key from [Google AI Studio](https://aistudio.google.com)
- Google Chrome

### Installation

1. Put the project folder somewhere on your computer, for example `C:\ripple-local`.
2. Open the folder, click the address bar, type `cmd` and press **Enter**.
3. Create your settings file:

   ```bat
   if not exist .env copy .env.example .env
   notepad .env
   ```

4. Replace `paste-your-key-here` with your Gemini key (no quotes, no spaces) and save.
5. Install and start:

   ```bash
   npm install
   npm start
   ```

6. Open <http://localhost:3000> in Chrome.

Keep the terminal window open while using RIPPLE. Press **Ctrl+C** to stop it. After changing `.env`, stop and run `npm start` again.

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `GEMINI_API_KEY` | Your Gemini API key (required for AI features) | none |
| `GEMINI_MODEL` | Gemini model to use | `gemini-3.8-flash` |
| `PORT` | Local server port | `3000` |

## Project Structure

```text
ripple-local/
├── public/
│   └── favicon.svg
├── screenshots/
├── .env.example
├── .gitignore
├── index.html          # User interface and local rule engine
├── server.js           # Express server and Gemini integration
├── package.json
├── package-lock.json
└── README.md
```

## API

The browser sends all AI requests to `POST /api/ai` as `{ "action": "...", "payload": { } }`.

| Action | What it does |
|---|---|
| `generate_scenario` | Builds a scenario from a description |
| `expand_consequence` | Adds downstream, overlooked or alternative effects |
| `explain_consequence` | Explains, challenges or simplifies a node |
| `generate_alternatives` | Proposes alternative decisions |
| `analyze_impact` | Analyses the current graph |
| `generate_report` | Writes a report |
| `ask_ripple` | Answers questions about the scenario |

## Privacy and Security

- The API key stays on the local server and is never sent to the browser.
- `.env` is listed in `.gitignore`. Never commit or share it.
- The server listens only on your own computer (`127.0.0.1`).
- Scenarios are saved in your browser. Text and scenario details used in AI features are sent to Google Gemini.

## Author

**Sherene**
