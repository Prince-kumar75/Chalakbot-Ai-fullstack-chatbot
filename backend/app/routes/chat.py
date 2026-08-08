from fastapi import APIRouter, Depends, HTTPException, status
from typing import List, Optional
from pydantic import BaseModel, Field

from app.schemas.schemas import ConversationResponse, ConversationDetailResponse, MessageResponse
from app.database.database import db
from app.utils.security import get_current_user
from app.services.ai_service import generate_ai_response

router = APIRouter(tags=["Chat & Conversations"])

# Input schema for chat POST endpoint
class ChatRequest(BaseModel):
    content: str = Field(..., min_length=1)
    conversation_id: Optional[str] = None

class ChatResponse(BaseModel):
    conversation_id: str
    user_message: MessageResponse
    ai_message: MessageResponse

@router.post("/chat", response_model=ChatResponse)
async def chat_with_ai(
    payload: ChatRequest,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["id"]
    conv_id = payload.conversation_id
    
    # 1. If no conversation_id is supplied, start a new conversation
    if not conv_id:
        title = payload.content[:35]
        if len(payload.content) > 35:
            title += "..."
        conv = await db.create_conversation(title=title, user_id=user_id)
        conv_id = conv["id"]
    else:
        # Verify the conversation exists and belongs to the user
        conv = await db.get_conversation(conv_id, user_id)
        if not conv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found or access denied."
            )
            
    # 2. Get past messages for context history (limit to last 20 messages for prompt efficiency)
    past_messages = await db.get_messages_by_conversation(conv_id)
    history_context = [
        {"role": msg["role"], "content": msg["content"]}
        for msg in past_messages[-20:]
    ]

    # 3. Save the new user message to database
    user_msg = await db.create_message(conversation_id=conv_id, role="user", content=payload.content)
    
    # 4. Generate AI Response using Gemini with context history
    ai_reply = await generate_ai_response(history=history_context, new_message=payload.content)
    
    # 5. Save the AI response to database
    ai_msg = await db.create_message(conversation_id=conv_id, role="assistant", content=ai_reply)
    
    return {
        "conversation_id": conv_id,
        "user_message": user_msg,
        "ai_message": ai_msg
    }

@router.get("/conversations", response_model=List[ConversationResponse])
async def list_conversations(current_user: dict = Depends(get_current_user)):
    user_id = current_user["id"]
    return await db.get_conversations_by_user(user_id)

@router.get("/conversations/{conversation_id}", response_model=ConversationDetailResponse)
async def get_conversation_details(
    conversation_id: str,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["id"]
    conv = await db.get_conversation(conversation_id, user_id)
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found or access denied."
        )
    
    messages = await db.get_messages_by_conversation(conversation_id)
    conv["messages"] = messages
    return conv

@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_200_OK)
async def delete_conversation(
    conversation_id: str,
    current_user: dict = Depends(get_current_user)
):
    user_id = current_user["id"]
    success = await db.delete_conversation(conversation_id, user_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found, or not authorized to delete."
        )
    return {"status": "success", "message": "Conversation deleted."}
