import os
import logging
import google.generativeai as genai
from typing import List, Dict, Any

logger = logging.getLogger("ai_service")

# Retrieve configuration
API_KEY = os.getenv("GEMINI_API_KEY", "")
MODEL_NAME = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")

# Configure Google Generative AI
if API_KEY:
    try:
        genai.configure(api_key=API_KEY)
        logger.info(f"Gemini API successfully configured using model: {MODEL_NAME}")
    except Exception as e:
        logger.error(f"Failed to configure Gemini API: {e}")
else:
    logger.warning("GEMINI_API_KEY is not set. Backend will run in demo/echo mode.")

async def generate_ai_response(history: List[Dict[str, Any]], new_message: str) -> str:
    """
    Generates a response from the Gemini model incorporating past conversation history.
    """
    if not API_KEY:
        # User-friendly demo fallback
        return (
            "🤖 **[Demo Mode]** I am running in mock mode because the `GEMINI_API_KEY` is not set in the backend `.env` file.\n\n"
            f"Please obtain a free API key from [Google AI Studio](https://aistudio.google.com/) and paste it in `backend/.env` to chat with the real AI!\n\n"
            f"**Your Message:** {new_message}"
        )

    try:
        # Reconstruct chat contents list
        contents = []
        for msg in history:
            role = "user" if msg["role"] == "user" else "model"
            contents.append({
                "role": role,
                "parts": [{"text": msg["content"]}]
            })
        
        # Append the new message
        contents.append({
            "role": "user",
            "parts": [{"text": new_message}]
        })

        # Initialize the model and generate content
        model = genai.GenerativeModel(MODEL_NAME)
        
        # We run the synchronous SDK call in a separate thread to prevent blocking the event loop
        import anyio
        def _generate():
            response = model.generate_content(contents)
            return response.text
            
        response_text = await anyio.to_thread.run_sync(_generate)
        return response_text

    except Exception as e:
        logger.error(f"Error during Gemini API generation: {e}")
        return f"⚠️ **Error generating AI response:** {str(e)}"
