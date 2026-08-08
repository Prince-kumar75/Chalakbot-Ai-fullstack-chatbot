from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

# --- Authentication Schemas ---

class UserRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6)

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class UserResponse(BaseModel):
    id: str
    username: str
    created_at: str

    class Config:
        from_attributes = True

# --- Message Schemas ---

class MessageCreate(BaseModel):
    content: str = Field(..., min_length=1)

class MessageResponse(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    created_at: str

    class Config:
        from_attributes = True

# --- Conversation Schemas ---

class ConversationCreate(BaseModel):
    title: Optional[str] = Field(None, max_length=100)

class ConversationResponse(BaseModel):
    id: str
    title: str
    user_id: str
    created_at: str
    
    class Config:
        from_attributes = True

class ConversationDetailResponse(ConversationResponse):
    messages: List[MessageResponse] = []
