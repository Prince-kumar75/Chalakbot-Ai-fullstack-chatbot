# ChalakbotAI - Full-Stack AI Chatbot Web Application

NexusAI is a premium, full-stack, context-aware AI chatbot built with FastAPI on the backend and React (Vite) on the frontend. The system supports full user registration/login (using JWT security) and conversation history management.

The UI features a stunning, tone-on-tone **grey and black visual design** with glassmorphism panels, responsive layouts, typing indicators, and support for rendering lists, bold highlights, and code blocks returned by the AI.

---

## Technical Architecture

- **Backend:** FastAPI, Python 12, Pydantic, Passlib (bcrypt), PyJWT (python-jose).
- **Frontend:** React, Vite, Axios, Lucide React (for premium icons), custom responsive CSS3.
- **Database:** MongoDB (using Motor async client) with an **automatic SQLite fallback** if MongoDB is not running locally.
- **AI:** Google Generative AI (using the `google-generativeai` SDK with the fast `gemini-1.5-flash` model).

---

## Features

1. **Secure JWT Authentication:** User registration, password hashing (bcrypt), login, token issuance, and protected routes.
2. **Conversation History:** Save multiple chats, load historical messages, and delete old threads.
3. **Context Memory:** The chatbot retains message history to understand follow-up references.
4. **Instant SQLite Fallback:** Runs instantly without requiring manual database installations. It falls back to a local SQLite database (`chatbot.db`) if MongoDB isn't running.
5. **Interactive UI Suggestions:** Start blank chats immediately using the interactive prompt starter cards.
6. **Keyless Demo Mode:** Allows testing the application logic immediately even before setting up a Gemini API Key.

---

## Prerequisites

- **Python** (version 3.10+)
- **Node.js** (version 18+)
- *(Optional)* **MongoDB** (if you want to test the full production database mode)

---

## Setup Instructions

### 1. Configure the Backend

1. Navigate to the backend folder:
   ```bash
   cd backend
   ```

2. Create a virtual environment and activate it:
   ```bash
   python -m venv venv
   # On Windows (Command Prompt)
   venv\Scripts\activate
   # On Windows (PowerShell)
   venv\Scripts\Activate.ps1
   # On macOS/Linux
   source venv/bin/activate
   ```

3. Install required packages:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure the environment variables:
   Open the `backend/.env` file and input your settings. Specifically, to chat with the real AI, paste your Google Gemini API key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   ```
   *(You can obtain a free API key in seconds from [Google AI Studio](https://aistudio.google.com/))*

5. Start the backend dev server:
   ```bash
   python app/main.py
   ```
   The backend API will start at **http://localhost:8000** (interactive docs are available at `http://localhost:8000/docs`).

---

### 2. Configure the Frontend

1. Navigate to the frontend folder:
   ```bash
   cd ../frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   The frontend application will boot up at **http://localhost:3000** (or http://localhost:5173).

---

## Customizing CSS Variables
The aesthetic design of the application uses CSS custom properties defined in `frontend/src/index.css`. You can adjust colors to change look and feel:

```css
:root {
  --bg-main: #0c0c0e;             /* Primary grey-black background */
  --bg-sidebar: #121214;          /* Darker sidebar background */
  --bg-card: #18181c;             /* Glass panels backgrounds */
  --border-color: #26262b;        /* Subtle dark-grey border styling */
}
```
