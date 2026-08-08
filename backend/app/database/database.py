import os
import uuid
import logging
import sqlite3
from datetime import datetime
from typing import List, Dict, Any, Optional
import anyio
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import ServerSelectionTimeoutError

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("db_adapter")

# Read configs
MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "ai_chatbot")
SQLITE_PATH = os.getenv("SQLITE_PATH", "chatbot.db")

class DatabaseAdapter:
    def __init__(self):
        self.db_type = "sqlite"  # Default fallback
        self.mongo_client: Optional[AsyncIOMotorClient] = None
        self.mongo_db = None
        self.sqlite_conn = None

    async def connect(self):
        # Attempt MongoDB connection
        try:
            logger.info("Attempting to connect to MongoDB...")
            # Set a 2 second timeout for connection verification
            self.mongo_client = AsyncIOMotorClient(MONGODB_URI, serverSelectionTimeoutMS=2000)
            # Trigger a ping check
            await self.mongo_client.admin.command('ping')
            self.mongo_db = self.mongo_client[DB_NAME]
            self.db_type = "mongodb"
            logger.info("Successfully connected to MongoDB.")
        except (ServerSelectionTimeoutError, Exception) as e:
            logger.warning(f"MongoDB connection failed: {e}. Falling back to SQLite.")
            self.db_type = "sqlite"
            await self._init_sqlite()

    async def _init_sqlite(self):
        def _create_tables():
            conn = sqlite3.connect(SQLITE_PATH)
            cursor = conn.cursor()
            cursor.execute("PRAGMA foreign_keys = ON;")
            
            # Create Users table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    username TEXT UNIQUE NOT NULL,
                    hashed_password TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
            """)
            
            # Create Conversations table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS conversations (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
                );
            """)
            
            # Create Messages table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS messages (
                    id TEXT PRIMARY KEY,
                    conversation_id TEXT NOT NULL,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
                );
            """)
            conn.commit()
            conn.close()

        await anyio.to_thread.run_sync(_create_tables)
        logger.info(f"SQLite database initialized at {SQLITE_PATH}")

    # --- User Operations ---
    
    async def get_user_by_username(self, username: str) -> Optional[Dict[str, Any]]:
        if self.db_type == "mongodb":
            user = await self.mongo_db.users.find_one({"username": username})
            if user:
                user["id"] = user.pop("_id")
            return user
        else:
            def _get():
                conn = sqlite3.connect(SQLITE_PATH)
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
                row = cursor.fetchone()
                conn.close()
                return dict(row) if row else None
            return await anyio.to_thread.run_sync(_get)

    async def get_user_by_id(self, user_id: str) -> Optional[Dict[str, Any]]:
        if self.db_type == "mongodb":
            user = await self.mongo_db.users.find_one({"_id": user_id})
            if user:
                user["id"] = user.pop("_id")
            return user
        else:
            def _get():
                conn = sqlite3.connect(SQLITE_PATH)
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
                row = cursor.fetchone()
                conn.close()
                return dict(row) if row else None
            return await anyio.to_thread.run_sync(_get)

    async def create_user(self, username: str, hashed_password: str) -> Dict[str, Any]:
        user_id = uuid.uuid4().hex
        created_at = datetime.utcnow().isoformat()
        user_doc = {
            "id": user_id,
            "username": username,
            "hashed_password": hashed_password,
            "created_at": created_at
        }
        
        if self.db_type == "mongodb":
            mongo_doc = user_doc.copy()
            mongo_doc["_id"] = mongo_doc.pop("id")
            await self.mongo_db.users.insert_one(mongo_doc)
        else:
            def _create():
                conn = sqlite3.connect(SQLITE_PATH)
                cursor = conn.cursor()
                cursor.execute(
                    "INSERT INTO users (id, username, hashed_password, created_at) VALUES (?, ?, ?, ?)",
                    (user_id, username, hashed_password, created_at)
                )
                conn.commit()
                conn.close()
            await anyio.to_thread.run_sync(_create)
            
        return user_doc

    # --- Conversation Operations ---

    async def create_conversation(self, title: str, user_id: str) -> Dict[str, Any]:
        conv_id = uuid.uuid4().hex
        created_at = datetime.utcnow().isoformat()
        conv_doc = {
            "id": conv_id,
            "title": title,
            "user_id": user_id,
            "created_at": created_at
        }

        if self.db_type == "mongodb":
            mongo_doc = conv_doc.copy()
            mongo_doc["_id"] = mongo_doc.pop("id")
            await self.mongo_db.conversations.insert_one(mongo_doc)
        else:
            def _create():
                conn = sqlite3.connect(SQLITE_PATH)
                cursor = conn.cursor()
                cursor.execute(
                    "INSERT INTO conversations (id, title, user_id, created_at) VALUES (?, ?, ?, ?)",
                    (conv_id, title, user_id, created_at)
                )
                conn.commit()
                conn.close()
            await anyio.to_thread.run_sync(_create)

        return conv_doc

    async def get_conversations_by_user(self, user_id: str) -> List[Dict[str, Any]]:
        if self.db_type == "mongodb":
            cursor = self.mongo_db.conversations.find({"user_id": user_id}).sort("created_at", -1)
            conversations = []
            async for doc in cursor:
                doc["id"] = doc.pop("_id")
                conversations.append(doc)
            return conversations
        else:
            def _get():
                conn = sqlite3.connect(SQLITE_PATH)
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM conversations WHERE user_id = ? ORDER BY created_at DESC", (user_id,))
                rows = cursor.fetchall()
                conn.close()
                return [dict(r) for r in rows]
            return await anyio.to_thread.run_sync(_get)

    async def get_conversation(self, conv_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        if self.db_type == "mongodb":
            doc = await self.mongo_db.conversations.find_one({"_id": conv_id, "user_id": user_id})
            if doc:
                doc["id"] = doc.pop("_id")
            return doc
        else:
            def _get():
                conn = sqlite3.connect(SQLITE_PATH)
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM conversations WHERE id = ? AND user_id = ?", (conv_id, user_id))
                row = cursor.fetchone()
                conn.close()
                return dict(row) if row else None
            return await anyio.to_thread.run_sync(_get)

    async def delete_conversation(self, conv_id: str, user_id: str) -> bool:
        # Verify ownership first
        conv = await self.get_conversation(conv_id, user_id)
        if not conv:
            return False

        if self.db_type == "mongodb":
            await self.mongo_db.conversations.delete_one({"_id": conv_id})
            await self.mongo_db.messages.delete_many({"conversation_id": conv_id})
        else:
            def _delete():
                conn = sqlite3.connect(SQLITE_PATH)
                cursor = conn.cursor()
                cursor.execute("PRAGMA foreign_keys = ON;")
                # Delete cascade will automatically delete messages due to FOREIGN KEY constraint
                cursor.execute("DELETE FROM conversations WHERE id = ?", (conv_id,))
                conn.commit()
                conn.close()
            await anyio.to_thread.run_sync(_delete)
        return True

    # --- Message Operations ---

    async def create_message(self, conversation_id: str, role: str, content: str) -> Dict[str, Any]:
        msg_id = uuid.uuid4().hex
        created_at = datetime.utcnow().isoformat()
        msg_doc = {
            "id": msg_id,
            "conversation_id": conversation_id,
            "role": role,
            "content": content,
            "created_at": created_at
        }

        if self.db_type == "mongodb":
            mongo_doc = msg_doc.copy()
            mongo_doc["_id"] = mongo_doc.pop("id")
            await self.mongo_db.messages.insert_one(mongo_doc)
        else:
            def _create():
                conn = sqlite3.connect(SQLITE_PATH)
                cursor = conn.cursor()
                cursor.execute(
                    "INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)",
                    (msg_id, conversation_id, role, content, created_at)
                )
                conn.commit()
                conn.close()
            await anyio.to_thread.run_sync(_create)

        return msg_doc

    async def get_messages_by_conversation(self, conversation_id: str) -> List[Dict[str, Any]]:
        if self.db_type == "mongodb":
            cursor = self.mongo_db.messages.find({"conversation_id": conversation_id}).sort("created_at", 1)
            messages = []
            async for doc in cursor:
                doc["id"] = doc.pop("_id")
                messages.append(doc)
            return messages
        else:
            def _get():
                conn = sqlite3.connect(SQLITE_PATH)
                conn.row_factory = sqlite3.Row
                cursor = conn.cursor()
                cursor.execute("SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC", (conversation_id,))
                rows = cursor.fetchall()
                conn.close()
                return [dict(r) for r in rows]
            return await anyio.to_thread.run_sync(_get)

# Global database adapter instance
db = DatabaseAdapter()
