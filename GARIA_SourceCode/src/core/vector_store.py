import chromadb
import os
import logging
from typing import Optional, Dict, Any, List
from pathlib import Path

# LlamaIndex Imports
from llama_index.core import StorageContext, Settings, VectorStoreIndex, SimpleDirectoryReader
from llama_index.vector_stores.chroma import ChromaVectorStore
from llama_index.embeddings.huggingface import HuggingFaceEmbedding # Dùng trực tiếp cái này

# Config & Utils
from src.core.config import DB_PATH, COLLECTION_NAME, DATA_PATH

# Cấu hình Logger
logger = logging.getLogger(__name__)

class VectorStore:
    """
    Quản lý ChromaDB Vector Store.
    Hỗ trợ chạy Offline Model thông qua biến môi trường từ main.py.
    """
    
    def __init__(self):
        """Khởi tạo kết nối tới ChromaDB và Load Model Offline."""
        self.db_path = DB_PATH
        self.collection_name = COLLECTION_NAME
        
        # 1. Kiểm tra và tạo thư mục DB
        if not self.db_path.exists():
            self.db_path.mkdir(parents=True, exist_ok=True)
        
        # 2. Khởi tạo Client (Persistent)
        try:
            logger.info(f"🔌 Connecting to ChromaDB at: {self.db_path}")
            self.client = chromadb.PersistentClient(path=str(self.db_path))
        except Exception as e:
            logger.critical(f"❌ FATAL ERROR: Không thể truy cập DB Path: {e}")
            raise e
        
        # 3. Load Embedding Model (Logic Offline quan trọng)
        # Ưu tiên lấy đường dẫn từ biến môi trường (do main.py set), nếu không có mới dùng default online
        model_name = os.environ.get("EMBEDDING_MODEL_NAME", "sentence-transformers/all-MiniLM-L6-v2")
        logger.info(f"🧠 Loading Embedding Model from: {model_name}")
        
        try:
            self.embed_model = HuggingFaceEmbedding(
                model_name=model_name,
                trust_remote_code=True
            )
            # Set Global Settings
            Settings.embed_model = self.embed_model
        except Exception as e:
            logger.error(f"❌ Lỗi load Embedding Model: {e}")
            raise e
        
        # 4. Lấy hoặc tạo Collection
        try:
            self.collection = self.client.get_or_create_collection(
                name=self.collection_name,
                metadata={"hnsw:space": "cosine"} 
            )
            count = self.collection.count()
            logger.info(f"📂 Collection Ready: '{self.collection_name}' (Count: {count})")
        except Exception as e:
            logger.error(f"❌ Lỗi khởi tạo Collection: {e}")
            raise e
        
        # 5. Wrapper cho LlamaIndex
        self.vector_store_wrapper = ChromaVectorStore(chroma_collection=self.collection)
        self.storage_context = StorageContext.from_defaults(vector_store=self.vector_store_wrapper)

    # ============================================================
    # PHƯƠNG THỨC CHO LLAMA_INDEX
    # ============================================================
    
    def get_index(self):
        """Lấy Index object để query."""
        return VectorStoreIndex.from_vector_store(
            self.vector_store_wrapper,
            embed_model=self.embed_model
        )

    # ============================================================
    # [QUAN TRỌNG] HÀM ADD FILE MỚI (Main.py cần cái này)
    # ============================================================

    def add_file(self, file_path: Path):
        """
        Đọc file, chunking và lưu vào Vector DB.
        Hàm này được gọi bởi Background Task trong main.py.
        """
        try:
            str_path = str(file_path)
            logger.info(f"➕ Adding file to DB: {file_path.name}")
            
            # 1. Sử dụng SimpleDirectoryReader để đọc file
            # input_files mong đợi một list
            reader = SimpleDirectoryReader(input_files=[str_path])
            documents = reader.load_data()
            
            # 2. Cập nhật metadata chuẩn (để sau này xóa được)
            # Lưu đường dẫn tuyệt đối để khớp với logic delete_file
            abs_path = str(file_path.resolve())
            for doc in documents:
                doc.metadata["file_name"] = file_path.name
                doc.metadata["source"] = abs_path 

            # 3. Đẩy vào Index (LlamaIndex sẽ tự chunking và embedding)
            index = VectorStoreIndex.from_documents(
                documents,
                storage_context=self.storage_context,
                embed_model=self.embed_model,
                show_progress=False
            )
            
            logger.info(f"✅ Successfully indexed: {file_path.name} ({len(documents)} docs/pages)")
            return True
            
        except Exception as e:
            logger.error(f"❌ Failed to add file {file_path.name}: {e}")
            return False

    # ============================================================
    # QUẢN LÝ DỮ LIỆU (Delete & Utils)
    # ============================================================

    def delete_file(self, filename: str) -> bool:
        """
        🗑️ DEEP DELETE: Xóa vector dựa trên metadata 'source'.
        """
        try:
            # Tái tạo đường dẫn tuyệt đối để tìm trong metadata
            full_path = (DATA_PATH / filename).resolve()
            target_source = str(full_path)

            logger.info(f"🗑️ Deleting vectors for: {filename}")
            
            # Xóa trong ChromaDB
            self.collection.delete(where={"source": target_source})
            
            # (Optional) Nếu dùng logic 'file_name' trong metadata thì dùng cái này an toàn hơn:
            # self.collection.delete(where={"file_name": filename}) 
            
            logger.info(f"✅ Deleted vectors for: {filename}")
            return True
        except Exception as e:
            logger.error(f"❌ Error deleting file {filename}: {e}")
            return False
    
    def get_indexed_files(self) -> set:
        """Lấy danh sách các file đang có trong DB."""
        try:
            count = self.collection.count()
            if count == 0: return set()

            # Chỉ lấy metadata source
            data = self.collection.get(include=["metadatas"])
            
            indexed_files = set()
            if data and "metadatas" in data:
                for meta in data["metadatas"]:
                    # Ưu tiên lấy từ file_name nếu có, không thì parse từ source
                    if meta.get("file_name"):
                         indexed_files.add(meta["file_name"])
                    elif meta.get("source"):
                        indexed_files.add(os.path.basename(str(meta["source"])))
            
            return indexed_files
        except Exception as e:
            logger.warning(f"⚠️ Error querying files: {e}")
            return set()

    def get_collection_stats(self) -> dict:
        try:
            count = self.collection.count()
            return {
                "collection": self.collection_name,
                "count": count,
                "model": getattr(self.embed_model, 'model_name', 'Unknown')
            }
        except Exception as e:
            return {"error": str(e)}

# Self-test
if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    store = VectorStore()
    print(store.get_collection_stats())