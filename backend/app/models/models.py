from pydantic import BaseModel, Field
from datetime import datetime
from typing import List

class UserDB(BaseModel):
    id: str
    username: str
    hashed_password: str
    created_at: datetime

class MessageDB(BaseModel):
    id: str
    conversation_id: str
    role: str  # 'user' or 'model'
    content: str
    created_at: datetime

class ConversationDB(BaseModel):
    id: str
    title: str
    user_id: str
    created_at: datetime
