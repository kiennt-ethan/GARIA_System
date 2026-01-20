import sqlite3
import json
import logging
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Optional, Any

# Import config
from src.core.config import DB_PATH

logger = logging.getLogger(__name__)

class ChatHistoryService:
    def __init__(self):
        # Đảm bảo thư mục tồn tại
        if not DB_PATH.exists():
            DB_PATH.mkdir(parents=True, exist_ok=True)
            
        self.db_path = DB_PATH / "chat_history.db"
        self._init_db()

    def _init_db(self):
        """Khởi tạo bảng nếu chưa có"""
        try:
            with sqlite3.connect(self.db_path) as conn:
                c = conn.cursor()
                # Bảng Sessions
                c.execute('''CREATE TABLE IF NOT EXISTS sessions
                             (id TEXT PRIMARY KEY, title TEXT, created_at TEXT, is_pinned INTEGER DEFAULT 0)''')
                # Bảng Messages
                c.execute('''CREATE TABLE IF NOT EXISTS messages
                             (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, role TEXT, content TEXT, sources TEXT, created_at TEXT)''')
                
                # Migration: Kiểm tra cột is_pinned (cho tương thích ngược)
                try:
                    c.execute("SELECT is_pinned FROM sessions LIMIT 1")
                except sqlite3.OperationalError:
                    logger.info("🔄 Migrating DB: Adding 'is_pinned' column...")
                    c.execute("ALTER TABLE sessions ADD COLUMN is_pinned INTEGER DEFAULT 0")
                    
        except Exception as e:
            logger.error(f"❌ Database Init Error: {e}")

    # --- SESSION MANAGEMENT ---
    def create_session(self, title="New Chat"):
        import uuid
        session_id = str(uuid.uuid4())
        try:
            with sqlite3.connect(self.db_path) as conn:
                c = conn.cursor()
                c.execute("INSERT INTO sessions (id, title, created_at, is_pinned) VALUES (?, ?, ?, 0)", 
                          (session_id, title, datetime.now().isoformat()))
            return session_id
        except Exception as e:
            logger.error(f"Error creating session: {e}")
            return "error_session"

    def get_sessions(self):
        try:
            with sqlite3.connect(self.db_path) as conn:
                c = conn.cursor()
                c.execute("SELECT id, title, created_at, is_pinned FROM sessions ORDER BY is_pinned DESC, created_at DESC")
                rows = c.fetchall()
            return [{"id": r[0], "title": r[1], "created_at": r[2], "is_pinned": bool(r[3])} for r in rows]
        except Exception as e:
            logger.error(f"Error getting sessions: {e}")
            return []

    def rename_session(self, session_id, new_title):
        try:
            with sqlite3.connect(self.db_path) as conn:
                conn.execute("UPDATE sessions SET title = ? WHERE id = ?", (new_title, session_id))
        except Exception as e:
            logger.error(f"Error renaming session: {e}")

    def delete_session(self, session_id):
        try:
            with sqlite3.connect(self.db_path) as conn:
                conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
                conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
        except Exception as e:
            logger.error(f"Error deleting session: {e}")

    def toggle_pin(self, session_id):
        try:
            with sqlite3.connect(self.db_path) as conn:
                c = conn.cursor()
                c.execute("SELECT is_pinned FROM sessions WHERE id = ?", (session_id,))
                row = c.fetchone()
                if row:
                    new_status = 0 if row[0] else 1
                    c.execute("UPDATE sessions SET is_pinned = ? WHERE id = ?", (new_status, session_id))
        except Exception as e:
            logger.error(f"Error toggling pin: {e}")

    # --- MESSAGE MANAGEMENT ---
    def add_message(self, session_id, role, content, sources=None):
        try:
            # Đảm bảo sources là JSON string hợp lệ hoặc None
            sources_json = json.dumps(sources) if sources and isinstance(sources, list) else None
            
            with sqlite3.connect(self.db_path) as conn:
                conn.execute("INSERT INTO messages (session_id, role, content, sources, created_at) VALUES (?, ?, ?, ?, ?)",
                             (session_id, role, content, sources_json, datetime.now().isoformat()))
        except Exception as e:
            logger.error(f"Error adding message: {e}")

    def get_messages(self, session_id) -> List[Dict[str, Any]]:
        try:
            with sqlite3.connect(self.db_path) as conn:
                c = conn.cursor()
                # 🔥 QUAN TRỌNG: Đã thêm cột 'id' vào câu lệnh SELECT 🔥
                c.execute("SELECT id, role, content, sources, created_at FROM messages WHERE session_id = ? ORDER BY id ASC", (session_id,))
                rows = c.fetchall()
            
            messages = []
            for r in rows:
                msg = {
                    "id": r[0],          # <--- ID tin nhắn (Frontend cần cái này để xóa)
                    "role": r[1],
                    "content": r[2],
                    "created_at": r[4]
                }
                # Xử lý JSON sources an toàn
                if r[3]:
                    try:
                        parsed_sources = json.loads(r[3])
                        msg["sources"] = parsed_sources if isinstance(parsed_sources, list) else []
                    except: 
                        msg["sources"] = []
                else:
                    msg["sources"] = []
                messages.append(msg)
            return messages
        except Exception as e:
            logger.error(f"Error getting messages: {e}")
            return []
        
    def delete_message(self, message_id: int) -> bool:
        """Xóa một tin nhắn cụ thể theo ID"""
        try:
            with sqlite3.connect(self.db_path) as conn:
                cursor = conn.cursor()
                cursor.execute("DELETE FROM messages WHERE id = ?", (message_id,))
                if cursor.rowcount > 0:
                    return True
            return False
        except Exception as e:
            logger.error(f"Error deleting message {message_id}: {e}")
            return False
        
    def get_history_context(self, session_id: str, limit: int = 5) -> List[Dict[str, str]]:
        """
        Lấy context lịch sử cho LLM.
        Chỉ lấy role và content, bỏ qua sources để tiết kiệm token.
        """
        if not session_id:
            return []
            
        try:
            messages = self.get_messages(session_id)
            # Lấy limit tin nhắn gần nhất
            recent_messages = messages[-limit:]
            
            # Chỉ trả về role và content cho Prompt
            clean_history = [
                {"role": m["role"], "content": m["content"]} 
                for m in recent_messages
            ]
            return clean_history
        except Exception as e:
            logger.error(f"Error getting history context: {e}")
            return []