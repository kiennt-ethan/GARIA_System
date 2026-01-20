import sys
import os
import shutil
import time
import webbrowser
import threading
import re
import logging
import asyncio 
import json
import warnings
from pathlib import Path
from datetime import datetime
from contextlib import asynccontextmanager
from typing import List, Optional, Set

# --- 1. PATH SETUP & ENVIRONMENTS ---
def get_path(relative_path):
    """Lấy đường dẫn: Ưu tiên thư mục bên cạnh file EXE trước, sau đó mới đến _MEIPASS"""
    # Lấy đường dẫn gốc nơi chứa file exe (hoặc file py đang chạy)
    if getattr(sys, 'frozen', False):
        application_path = os.path.dirname(sys.executable)
    else:
        application_path = os.path.dirname(os.path.abspath(__file__))
    # Kiểm tra xem file có tồn tại ở bên cạnh exe không (External)
    external_path = os.path.join(application_path, relative_path)
    if os.path.exists(external_path):
        return external_path

    # Nếu không, kiểm tra trong _MEIPASS (Internal - đóng gói sẵn)
    try:
        base_path = sys._MEIPASS
        internal_path = os.path.join(base_path, relative_path)
        if os.path.exists(internal_path):
            return internal_path
    except AttributeError:
        pass

    return external_path # Mặc định trả về đường dẫn external

# --- CẤU HÌNH MODEL OFFLINE (QUAN TRỌNG) ---
# Trỏ thẳng vào thư mục models/embedding vừa tạo
embedding_model_path = get_path(os.path.join("models", "embedding"))

# Kiểm tra xem model có thật sự ở đó không
if os.path.exists(os.path.join(embedding_model_path, "config.json")):
    print(f"✅ FOUND OFFLINE MODEL AT: {embedding_model_path}")
    
    # Ép LangChain/Sentence-Transformers dùng đường dẫn này thay vì tên online
    # CHÚ Ý: Biến môi trường này giúp đè cấu hình mặc định
    os.environ["EMBEDDING_MODEL_NAME"] = embedding_model_path 
    
    # Thiết lập Home cho chắc chắn (dự phòng)
    os.environ["HF_HOME"] = get_path("models")
    os.environ["SENTENCE_TRANSFORMERS_HOME"] = get_path("models")
else:
    print(f"⚠️ WARNING: Model not found at {embedding_model_path}. App will try to download...")

# Thêm đường dẫn backend vào sys.path để import module
CURRENT_FILE = Path(__file__).resolve()
BACKEND_DIR = CURRENT_FILE.parent 
PROJECT_ROOT = BACKEND_DIR.parent 

if str(BACKEND_DIR) not in sys.path: sys.path.insert(0, str(BACKEND_DIR))
if str(PROJECT_ROOT) not in sys.path: sys.path.insert(0, str(PROJECT_ROOT))

# --- FASTAPI & CORE ---
from fastapi import FastAPI, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, StreamingResponse 
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# --- CONFIG & LOGGING ---
os.environ["GRPC_VERBOSITY"] = "ERROR"
os.environ["GLOG_minloglevel"] = "2"
warnings.filterwarnings("ignore")

class ColoredFormatter(logging.Formatter):
    grey = "\x1b[38;20m"
    green = "\x1b[32;20m"
    yellow = "\x1b[33;20m"
    red = "\x1b[31;20m"
    bold_red = "\x1b[31;1m"
    reset = "\x1b[0m"
    format_str = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"

    FORMATS = {
        logging.DEBUG: grey + format_str + reset,
        logging.INFO: green + format_str + reset,
        logging.WARNING: yellow + format_str + reset,
        logging.ERROR: red + format_str + reset,
        logging.CRITICAL: bold_red + format_str + reset
    }

    def format(self, record):
        log_fmt = self.FORMATS.get(record.levelno, self.format_str)
        formatter = logging.Formatter(log_fmt, datefmt="%H:%M:%S")
        return formatter.format(record)

logger = logging.getLogger("GARIA_CORE")
logger.setLevel(logging.INFO)
ch = logging.StreamHandler()
ch.setFormatter(ColoredFormatter())
logger.addHandler(ch)

# --- MODULES IMPORTS ---
# Lưu ý: Import sau khi đã setup sys.path và env
from src.core.vector_store import VectorStore
from src.core.query_engine import QueryEngine
from src.core.config import DATA_PATH, DEFAULT_LLM_PROVIDER
from src.services.chat_history import ChatHistoryService 
from src.core.agent_tools import AgentTools

try: from src.services.voice_service import VoiceService
except ImportError: VoiceService = None
try: from src.services.enhanced_sync import EnhancedSyncService
except ImportError: EnhancedSyncService = None
try: from src.services.web_crawler import WebCrawlerService
except ImportError: WebCrawlerService = None

# --- APP STATE MANAGER ---
class AppState:
    def __init__(self):
        self.vector_store = None
        self.query_engine = None
        self.sync_service = None
        self.chat_service = None 
        self.voice_service = None
        self.web_crawler = None
        self.tools = AgentTools()
        self.processing_files: Set[str] = set()

    def initialize(self):
        logger.info("⚡ SYSTEM BOOT SEQUENCE INITIATED...")
        try:
            self.chat_service = ChatHistoryService()
            self.vector_store = VectorStore()
            self.query_engine = QueryEngine(self.vector_store)
            
            if EnhancedSyncService:
                self.sync_service = EnhancedSyncService(self.vector_store)
                if hasattr(self.sync_service, 'start_watching'): self.sync_service.start_watching()
                logger.info("✅ File Sync: ONLINE")
            
            if VoiceService:
                self.voice_service = VoiceService()
                logger.info("✅ Voice Module: ONLINE")
            
            if WebCrawlerService:
                self.web_crawler = WebCrawlerService()
                logger.info("✅ Web Crawler: ONLINE")

            logger.info(f"✅ CORE SYSTEMS: READY (Provider: {DEFAULT_LLM_PROVIDER.upper()})")

        except Exception as e:
            logger.critical(f"❌ SYSTEM FAILURE: {e}")
            # Không exit app để còn debug được lỗi trên console
            
state = AppState()

# --- BACKGROUND TASKS ---
async def process_file_background(filename: str, file_path: Path):
    try:
        logger.info(f"⚙️ START PROCESSING: {filename}")
        state.processing_files.add(filename)
        await asyncio.sleep(0.5) 
        
        if state.sync_service:
            await asyncio.to_thread(state.sync_service.process_file, file_path)
        elif state.vector_store:
            await asyncio.to_thread(state.vector_store.add_file, file_path)
            
        logger.info(f"✅ FINISHED PROCESSING: {filename}")
    except Exception as e:
        logger.error(f"❌ FAILED PROCESSING {filename}: {e}")
    finally:
        if filename in state.processing_files:
            state.processing_files.remove(filename)

# --- LIFECYCLE ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    state.initialize()
    yield
    if state.sync_service and hasattr(state.sync_service, 'stop_watching'):
        state.sync_service.stop_watching()
    logger.info("🛑 SYSTEM SHUTDOWN COMPLETED")

app = FastAPI(title="GARIA Kernel", version="7.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

# --- DATA MODELS ---
class ChatSessionRequest(BaseModel): title: str
class UpdateSessionRequest(BaseModel): title: str
class ChatRequest(BaseModel):
    session_id: str             
    question: str               
    use_general_knowledge: bool = False 
    selected_files: List[str] = []      
    user_info: Optional[dict] = None
class DeleteRequest(BaseModel): filename: str
class WebImportRequest(BaseModel): url: str
class SourceRequest(BaseModel): path: str 
class OpenFileRequest(BaseModel): path: str

# --- UTILS ---
def clean_response(text: str) -> str:
    if not text: return ""
    text = re.sub(r'[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]', '', text).strip()
    patterns = [
        r"\n(\s*|\*+|#+)\s*(Tài liệu|Nguồn)\s+(tham khảo|trích dẫn).*$", 
        r"\n(\s*|\*+|#+)\s*(References|Sources|Citations).*$",           
        r"\n-+\s*$"
    ]
    for p in patterns:
        text = re.sub(p, "", text, flags=re.DOTALL | re.IGNORECASE | re.MULTILINE)
    return text.strip()

# --- API ENDPOINTS ---

@app.get("/api/system/status")
async def check_system_status(): return {"needs_rebuild": False}

@app.post("/api/system/open_file")
async def api_open_file(req: OpenFileRequest):
    try:
        req_path = req.path.strip()
        logger.info(f"📂 OPEN REQUEST: {req_path}")
        target_path = Path(req_path)
        if not target_path.exists():
            potential_path = DATA_PATH / req_path
            if potential_path.exists(): target_path = potential_path
        
        if not target_path.exists(): raise FileNotFoundError(f"Path not found: {req_path}")
        result = state.tools.open_file_on_device(str(target_path))
        return {"status": "success", "message": result}
    except Exception as e:
        logger.error(f"Open Error: {e}")
        return {"status": "error", "message": str(e)}

@app.post("/api/system/open_folder")
async def open_data_folder():
    try:
        if not DATA_PATH.exists(): os.makedirs(DATA_PATH)
        state.tools.open_file_on_device(str(DATA_PATH))
        return {"status": "opened"}
    except Exception as e:
        logger.error(f"Open Folder Error: {e}")
        return {"status": "error", "message": str(e)}

# --- FILE MANAGEMENT ---
@app.get("/api/files")
async def list_files():
    indexed_files = set()
    if state.vector_store:
        try: indexed_files = state.vector_store.get_indexed_files()
        except: pass

    files = []
    if DATA_PATH.exists():
        for f in DATA_PATH.rglob("*"):
            if f.is_file() and not f.name.startswith(('~', '.', 'tmp')):
                status = "Ready"
                if f.name in state.processing_files: status = "Processing"
                elif f.name not in indexed_files: status = "Pending"
                
                size_mb = f.stat().st_size / (1024 * 1024)
                files.append({
                    "name": f.name,
                    "type": f.suffix.upper().replace('.', '') or "FILE",
                    "path": f.relative_to(DATA_PATH).as_posix(),
                    "size": f"{size_mb:.2f} MB",
                    "date": datetime.fromtimestamp(f.stat().st_mtime).strftime('%d/%m %H:%M'),
                    "status": status
                })
    files.sort(key=lambda x: (0 if x['status'] == 'Processing' else 1, x['date']), reverse=True)
    return {"files": files}

@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...), bg_tasks: BackgroundTasks = None):
    try:
        if not DATA_PATH.exists(): DATA_PATH.mkdir(parents=True)
        safe_filename = re.sub(r'[^\w\-_\.]', '_', file.filename)
        file_path = DATA_PATH / safe_filename
        with file_path.open("wb") as buffer: shutil.copyfileobj(file.file, buffer)
        if bg_tasks: bg_tasks.add_task(process_file_background, safe_filename, file_path)
        logger.info(f"📥 UPLOADED: {safe_filename}")
        return {"status": "success", "message": f"Uploaded {safe_filename}"}
    except Exception as e: 
        logger.error(f"Upload Fail: {e}")
        raise HTTPException(500, str(e))

@app.post("/api/delete")
async def delete_file(req: DeleteRequest):
    try:
        filename = req.filename
        file_path = DATA_PATH / filename
        if state.vector_store:
            try: state.vector_store.delete_file(filename)
            except Exception as e: logger.warning(f"Vector delete warning: {e}")
        if file_path.exists():
            os.remove(file_path)
            logger.info(f"🗑️ DELETED: {filename}")
        else: logger.warning(f"File not found: {filename}")
        return {"status": "success"}
    except Exception as e: 
        logger.error(f"Delete Error: {e}")
        raise HTTPException(500, str(e))

@app.post("/api/rebuild")
async def rebuild_database(bg_tasks: BackgroundTasks):
    if state.sync_service:
        bg_tasks.add_task(state.sync_service.initial_sync)
        logger.info("🔄 REBUILD TRIGGERED")
        return {"status": "success"}
    return {"status": "error", "message": "Sync service not active"}

# --- EXTERNAL SOURCES ---
@app.get("/api/sources")
async def get_sources():
    if not state.sync_service: return [str(DATA_PATH)]
    return state.sync_service.source_manager.get_all_sources()

@app.post("/api/sources")
async def add_source(req: SourceRequest, bg_tasks: BackgroundTasks):
    if not state.sync_service: raise HTTPException(503, "Sync Service unavailable")
    res = state.sync_service.source_manager.add_source(req.path)
    if res["status"] == "success": bg_tasks.add_task(state.sync_service.initial_sync)
    return res

@app.post("/api/sources/remove")
async def remove_source(req: SourceRequest):
    if not state.sync_service: raise HTTPException(503, "Sync Service unavailable")
    return state.sync_service.source_manager.remove_source(req.path)

@app.post("/api/import/web")
async def import_from_web(req: WebImportRequest):
    if not state.web_crawler: raise HTTPException(503, "Web Crawler Service Missing")
    try:
        if not req.url.startswith(("http", "https")): raise HTTPException(400, "Invalid URL")
        result = await asyncio.to_thread(state.web_crawler.crawl_and_save, req.url)
        return result
    except Exception as e:
        logger.error(f"Web Import Error: {e}")
        raise HTTPException(500, str(e))

# --- QUERY & STREAMING ---
@app.post("/api/query")
async def query_stream(request: ChatRequest):
    if not state.query_engine:
        return JSONResponse({"answer": "System initializing...", "sources": []})

    async def event_generator():
        sources = [] 
        try:
            current_mode = "hybrid" if request.use_general_knowledge else "strict"
            mode_str = "HYBRID 🌐" if request.use_general_knowledge else "STRICT 🔒"
            files_str = f"({len(request.selected_files)} files)" if request.selected_files else "(No files)"
            
            user = request.user_info or {}
            user_context_str = f"""
            [HỒ SƠ NGƯỜI DÙNG]
            - Họ tên: {user.get('name', 'Bạn')}
            - Ngày sinh: {user.get('dob', 'Chưa rõ')}
            """
            
            logger.info(f"🧠 QUERY: {request.question[:30]}... | Mode: {mode_str} {files_str}")

            chroma_filter = None
            should_use_rag = False
            if request.selected_files and len(request.selected_files) > 0:
                should_use_rag = True
                if len(request.selected_files) == 1:
                    chroma_filter = {"source": request.selected_files[0]}
                else:
                    chroma_filter = {"source": {"$in": request.selected_files}}

            if state.chat_service:
                state.chat_service.add_message(request.session_id, "user", request.question)
            
            history = state.chat_service.get_history_context(request.session_id, limit=6) if state.chat_service else []

            result = await state.query_engine.query(
                question=request.question,
                chat_history=history,
                use_general_knowledge=request.use_general_knowledge,
                enable_rag=should_use_rag,
                filters=chroma_filter,
                user_context=user_context_str
            )

            final_answer = clean_response(result['answer'])
            sources = result.get('sources', [])
            
            yield json.dumps({"type": "meta", "mode": current_mode}) + "\n"
            if sources: yield json.dumps({"sources": sources, "type": "sources"}) + "\n"

            words = final_answer.split(" ")
            chunk_size = 3
            for i in range(0, len(words), chunk_size):
                chunk = " ".join(words[i:i+chunk_size]) + " "
                yield json.dumps({"token": chunk, "type": "content"}) + "\n"
                await asyncio.sleep(0.015) 

            if state.chat_service:
                final_sources_to_save = list(sources) 
                final_sources_to_save.append({ "type": "meta_mode", "value": current_mode })
                state.chat_service.add_message(
                    request.session_id, "assistant", final_answer, sources=final_sources_to_save
                )
            
            yield json.dumps({"type": "done"}) + "\n"
            logger.info("✅ RESPONSE SENT")

        except Exception as e:
            logger.error(f"❌ STREAM ERROR: {e}")
            yield json.dumps({"token": f"\n[SYSTEM ERROR]: {str(e)}", "type": "error"}) + "\n"

    return StreamingResponse(event_generator(), media_type="application/x-ndjson")

# --- SESSION API ---
@app.get("/api/chat/sessions")
async def get_sessions(): return state.chat_service.get_sessions() if state.chat_service else []

@app.post("/api/chat/sessions")
async def create_session(req: ChatSessionRequest): 
    return {"id": state.chat_service.create_session(req.title)} if state.chat_service else {"id": "mock"}

@app.patch("/api/chat/sessions/{session_id}")
async def rename_session(session_id: str, req: UpdateSessionRequest): 
    if state.chat_service: state.chat_service.rename_session(session_id, req.title)
    return {"status": "ok"}

@app.patch("/api/chat/sessions/{session_id}/pin")
async def toggle_pin_session(session_id: str):
    if state.chat_service: state.chat_service.toggle_pin(session_id)
    return {"status": "ok"}

@app.delete("/api/chat/sessions/{session_id}")
async def delete_session(session_id: str):
    if state.chat_service: state.chat_service.delete_session(session_id)
    return {"status": "success"}

@app.delete("/api/chat/messages/{message_id}")
async def delete_single_message(message_id: int):
    if state.chat_service:
        success = state.chat_service.delete_message(message_id)
        if success: return {"status": "success"}
    raise HTTPException(status_code=404, detail="Message not found")

@app.get("/api/chat/sessions/{session_id}/messages")
async def get_messages(session_id: str): 
    return state.chat_service.get_messages(session_id) if state.chat_service else []

@app.get("/api/chat/sessions/{session_id}/download")
async def download_chat(session_id: str):
    if not state.chat_service: raise HTTPException(404, "Service unavailable")
    msgs = state.chat_service.get_messages(session_id)
    content = f"Session {session_id}\n\n" + "\n".join([f"[{m['role']}]: {m['content']}" for m in msgs])
    filename = f"chat_{session_id}.txt"
    file_path = DATA_PATH / filename
    with open(file_path, "w", encoding="utf-8") as f: f.write(content)
    return FileResponse(path=file_path, filename=filename, media_type='text/plain')

# --- VOICE ---
@app.post("/api/voice/transcribe")
async def transcribe_voice(file: UploadFile = File(...)):
    if not state.voice_service: return {"status": "error", "text": "Voice service not initialized"}
    temp_path = DATA_PATH / f"voice_temp_{int(time.time())}.webm"
    try:
        with temp_path.open("wb") as buffer: shutil.copyfileobj(file.file, buffer)
        logger.info("🎙️ PROCESSING VOICE...")
        text = state.voice_service.transcribe_audio(temp_path)
        logger.info(f"🗣️ RECOGNIZED: {text}")
        return {"status": "success", "text": text}
    except Exception as e:
        logger.error(f"Voice Error: {e}")
        return {"status": "error", "text": ""}
    finally:
        if temp_path.exists(): os.remove(temp_path)

# --- STATIC FILES SERVER (Front-end React) ---
# Xử lý: Nếu file đóng gói có folder 'static' (trong _MEIPASS) thì dùng, không thì dùng 'static' local
static_dir = get_path("static") # Dùng hàm get_path đã viết ở trên
if os.path.exists(static_dir):
    # Mount assets
    assets_dir = os.path.join(static_dir, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
    
    # Catch-all route cho React Router
    @app.get("/{full_path:path}")
    async def serve_react_app(full_path: str):
        if full_path.startswith("api"):
            return {"error": "API Route Not Found"}
        
        index_path = os.path.join(static_dir, "index.html")
        if os.path.exists(index_path):
            return FileResponse(index_path)
        return {"error": "Frontend Build Not Found (index.html missing)"}
else:
    logger.warning("⚠️ STATIC FOLDER NOT FOUND - Frontend will not be served.")

# --- MAIN EXECUTION ---
def open_browser():
    """Đợi server khởi động rồi mở trình duyệt"""
    time.sleep(2)
    webbrowser.open("http://127.0.0.1:8000/")

if __name__ == "__main__":
    import uvicorn
    print(r"""
   ______ ___    ____  ____ ___
  / ____//   |  / __ \/  _//   |
 / / __ / /| | / /_/ // / / /| |
/ /_/ // ___ |/ _, _// / / ___ |
\____//_/  |_/_/ |_/___//_/  |_|
Generative AI Retrieval-Augmented Intelligent Assistant
    """)
    
    # Mở trình duyệt ở luồng phụ
    threading.Thread(target=open_browser, daemon=True).start()
    
    # [QUAN TRỌNG] Chạy app trực tiếp, KHÔNG dùng string "main:app"
    try:
        uvicorn.run(app, host="127.0.0.1", port=8000)
    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
        input("Press Enter to exit...")