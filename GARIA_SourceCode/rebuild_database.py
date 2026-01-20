import sys
import os
import shutil
from pathlib import Path

# Setup Path
BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

if sys.platform.startswith('win'):
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')

# Import
try:
    from src.core.config import DB_PATH, DATA_PATH
    from src.core.data_loader import AdvancedDataLoader # <--- Dùng cái mới
    from src.core.vector_store import VectorStore
    # Nếu dùng LlamaIndex VectorStoreIndex trực tiếp:
    from llama_index.core import VectorStoreIndex, StorageContext, Settings
    from llama_index.vector_stores.chroma import ChromaVectorStore
    from src.core.models import get_gemini_llm, get_embed_model
    import chromadb
except ImportError as e:
    print(f"Import Error: {e}")
    sys.exit(1)

def rebuild():
    print("🚀 BẮT ĐẦU XÂY DỰNG LẠI DỮ LIỆU TOÀN DIỆN...")
    
    # 1. Xóa sạch DB cũ
    if os.path.exists(DB_PATH):
        try:
            shutil.rmtree(DB_PATH)
            print("🗑️ Đã xóa DB cũ.")
        except Exception as e:
            print(f"⚠️ Không xóa được DB (có thể đang mở): {e}")

    # 2. Cấu hình AI
    Settings.llm = get_gemini_llm()
    Settings.embed_model = get_embed_model()

    # 3. Load & Xử lý dữ liệu (ETL)
    loader = AdvancedDataLoader()
    
    # --- CẤU HÌNH CRAWL WEB TẠI ĐÂY ---
    target_urls = [
        # "https://example.com/bai-viet-toan-hoc",
        # Bạn có thể thêm link vào đây
    ]
    
    docs = loader.load_data(DATA_PATH, web_urls=target_urls)
    
    if not docs:
        print("❌ Không tìm thấy dữ liệu nào để xử lý!")
        return

    # 4. Đưa vào Vector DB
    print("⚙️ Đang Embedding và Indexing (Quá trình này có thể lâu)...")
    client = chromadb.PersistentClient(path=str(DB_PATH))
    collection = client.get_or_create_collection("rag_documents")
    vector_store = ChromaVectorStore(chroma_collection=collection)
    storage_context = StorageContext.from_defaults(vector_store=vector_store)

    index = VectorStoreIndex.from_documents(
        docs, 
        storage_context=storage_context,
        show_progress=True
    )
    
    print(f"🎉 Hoàn tất! Đã index thành công {len(docs)} segments.")

if __name__ == "__main__":
    rebuild()