import os
import sys
import logging
from pathlib import Path
from dotenv import load_dotenv
from llama_index.core import Settings
from llama_index.core.node_parser import SentenceSplitter

# --- HÀM TÌM ĐƯỜNG DẪN THỰC TẾ ---
def get_base_path():
    # Kiểm tra xem có đang chạy trong file .exe hay không
    if getattr(sys, 'frozen', False):
        return Path(sys.executable).parent
    else:
        # Chạy code thường
        return Path(__file__).parent.parent.parent

# --- LOAD .ENV ---
base_path = get_base_path()
env_path = base_path / ".env"

# Debug in ra để biết nó tìm ở đâu
print(f"🔍 System Base Path: {base_path}")
print(f"🔍 Loading .env from: {env_path}")

load_dotenv(dotenv_path=env_path)

# ================= 1. PATH SETUP =================
# Xác định đường dẫn gốc (Giả sử file này ở src/core/config.py -> Root là 3 cấp cha)
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
DATA_PATH = PROJECT_ROOT / "data"
DB_PATH = PROJECT_ROOT / "db"
LOG_PATH = PROJECT_ROOT / "logs"
ENV_PATH = PROJECT_ROOT / ".env"

# Tự động tạo các thư mục cần thiết
for p in [DATA_PATH, DB_PATH, LOG_PATH]:
    p.mkdir(parents=True, exist_ok=True)

# ================= 2. LOAD ENVIRONMENT VARIABLES =================
load_dotenv(ENV_PATH)

# --- Provider Selection ---
# Mặc định là 'gemini'. Nếu Gemini lỗi, hệ thống sẽ tự failover sang 'openrouter'
DEFAULT_LLM_PROVIDER = os.getenv("DEFAULT_LLM_PROVIDER", "gemini").lower()

# --- Google Gemini Config ---
# Ưu tiên dùng tên biến GOOGLE_API_KEY chuẩn của thư viện
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY")
# Dùng Flash 1.5 hoặc 2.0 Flash (bản ổn định)
GEMINI_MODEL_NAME = os.getenv("GEMINI_MODEL_NAME", "models/gemini-2.5-flash")

# --- OpenRouter Config ---
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
# 👇 CẬP NHẬT MODEL XIAOMI (Hoặc lấy từ .env)
OPENROUTER_MODEL_NAME = os.getenv("OPENROUTER_MODEL_NAME", "xiaomi/mimo-v2-flash:free")

# --- Embedding Config ---
EMBEDDING_MODEL_NAME = os.getenv("EMBEDDING_MODEL_NAME", "intfloat/multilingual-e5-small")
EMBEDDING_DEVICE = "cpu" # Hoặc "cuda" nếu có GPU

# --- Validation Log ---
if not GOOGLE_API_KEY:
    print(f"⚠️ CẢNH BÁO: Thiếu GOOGLE_API_KEY. Chế độ Gemini/Voice/OCR sẽ không hoạt động.")
if not OPENROUTER_API_KEY:
    print(f"⚠️ CẢNH BÁO: Thiếu OPENROUTER_API_KEY. Chế độ OpenRouter/Xiaomi sẽ không hoạt động.")

# ================= 3. RAG STRATEGY (CHUNKING) =================
# Chunk Size 1024: Tốt cho Excel Row-based (giữ được nhiều cột) và văn bản tiếng Việt
CHUNK_SIZE = int(os.getenv("CHUNK_SIZE", 1024))
CHUNK_OVERLAP = int(os.getenv("CHUNK_OVERLAP", 200))
CONTEXT_WINDOW = 200000 

# Cấu hình Global cho LlamaIndex (Safe Default)
Settings.llm = None 
Settings.embed_model = None 
Settings.text_splitter = SentenceSplitter(
    chunk_size=CHUNK_SIZE,
    chunk_overlap=CHUNK_OVERLAP,
    paragraph_separator="\n\n"
)
Settings.context_window = CONTEXT_WINDOW

# ================= 4. SYSTEM SETTINGS =================
LLM_TEMPERATURE = float(os.getenv("LLM_TEMPERATURE", 0.3))
LLM_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", 2048))

COLLECTION_NAME = "rag_documents"

# 👇 Đã thêm định dạng ảnh cho OCR
SUPPORTED_EXTENSIONS = [
    ".txt", ".md", 
    ".pdf", ".docx", ".doc", 
    ".xlsx", ".xls", ".csv",
    ".jpg", ".jpeg", ".png"
]

if __name__ == "__main__":
    print(f"✅ Config Loaded Successfully.")
    print(f"   - Root: {PROJECT_ROOT}")
    print(f"   - Provider Ưu Tiên: {DEFAULT_LLM_PROVIDER.upper()}")
    print(f"   - Gemini Model: {GEMINI_MODEL_NAME}")
    print(f"   - OpenRouter Model: {OPENROUTER_MODEL_NAME}")
    print(f"   - Chunk Size: {CHUNK_SIZE}")