# File: backend/services/incremental_indexing.py
# TÍNH NĂNG MỚI: Chỉ index phần thay đổi, không index lại toàn bộ file

import difflib
from pathlib import Path
from typing import List, Dict, Tuple
from llama_index.core import Document
from llama_index.core.node_parser import SentenceSplitter
from src.utils.logger import get_logger

logger = get_logger(__name__)

class IncrementalIndexer:
    """
    Incremental Indexing Engine - Chỉ index phần thay đổi.
    
    Strategy:
    1. Chia file thành chunks (sentences/paragraphs)
    2. So sánh với version cũ (difflib)
    3. Chỉ index chunks bị thay đổi
    4. Xóa chunks cũ, thêm chunks mới
    """
    
    def __init__(self, chunk_size: int = 512, chunk_overlap: int = 50):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.splitter = SentenceSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap
        )
        
        # Cache nội dung cũ của files (in-memory)
        self.file_cache = {}  # {file_path: {chunk_id: content}}
    
    def detect_changes(self, file_path: Path, new_content: str) -> Dict[str, List]:
        """
        Phát hiện thay đổi giữa version cũ và mới.
        
        Returns:
            dict: {
                "added": [chunk_indices],
                "removed": [chunk_indices],
                "modified": [chunk_indices]
            }
        """
        file_path_str = str(file_path.absolute())
        
        # Lấy nội dung cũ từ cache
        old_chunks = self.file_cache.get(file_path_str, {})
        
        # Chia nội dung mới thành chunks
        new_doc = Document(text=new_content)
        new_nodes = self.splitter.get_nodes_from_documents([new_doc])
        new_chunks = {i: node.text for i, node in enumerate(new_nodes)}
        
        # Nếu là file mới (chưa có cache)
        if not old_chunks:
            logger.info(f"[INCREMENTAL] File mới, index toàn bộ {len(new_chunks)} chunks")
            self.file_cache[file_path_str] = new_chunks
            return {
                "added": list(new_chunks.keys()),
                "removed": [],
                "modified": []
            }
        
        # So sánh diff
        changes = self._compute_diff(old_chunks, new_chunks)
        
        # Cập nhật cache
        self.file_cache[file_path_str] = new_chunks
        
        logger.info(
            f"[INCREMENTAL] Phát hiện thay đổi: "
            f"+{len(changes['added'])} -{len(changes['removed'])} ~{len(changes['modified'])}"
        )
        
        return changes
    
    def _compute_diff(self, old_chunks: Dict[int, str], new_chunks: Dict[int, str]) -> Dict:
        """
        Tính toán diff giữa old và new chunks.
        """
        old_texts = list(old_chunks.values())
        new_texts = list(new_chunks.values())
        
        # Sử dụng difflib để tìm diff
        matcher = difflib.SequenceMatcher(None, old_texts, new_texts)
        
        added = []
        removed = []
        modified = []
        
        for tag, i1, i2, j1, j2 in matcher.get_opcodes():
            if tag == 'insert':
                # Chunks mới được thêm vào
                added.extend(range(j1, j2))
            elif tag == 'delete':
                # Chunks cũ bị xóa
                removed.extend(range(i1, i2))
            elif tag == 'replace':
                # Chunks bị sửa đổi
                removed.extend(range(i1, i2))
                added.extend(range(j1, j2))
        
        return {
            "added": added,
            "removed": removed,
            "modified": []  # Modified được handle bằng remove + add
        }
    
    def create_incremental_documents(
        self, 
        file_path: Path, 
        new_content: str,
        changes: Dict
    ) -> Tuple[List[Document], List[str]]:
        """
        Tạo documents cho phần thay đổi.
        
        Returns:
            Tuple[List[Document], List[str]]: 
                - Documents mới cần index
                - IDs của chunks cũ cần xóa
        """
        file_path_str = str(file_path.absolute())
        
        # Chia thành chunks
        new_doc = Document(text=new_content)
        new_nodes = self.splitter.get_nodes_from_documents([new_doc])
        
        # Tạo documents cho chunks mới/sửa đổi
        documents_to_add = []
        for idx in changes['added']:
            if idx < len(new_nodes):
                node = new_nodes[idx]
                doc = Document(
                    text=node.text,
                    metadata={
                        "file_name": file_path.name,
                        "file_path": file_path_str,
                        "chunk_index": idx,
                        "total_chunks": len(new_nodes)
                    }
                )
                documents_to_add.append(doc)
        
        # Tạo IDs cho chunks cần xóa
        # Format: {file_path}__chunk_{index}
        ids_to_remove = [
            f"{file_path_str}__chunk_{idx}" 
            for idx in changes['removed']
        ]
        
        logger.info(
            f"[INCREMENTAL] Chuẩn bị: "
            f"Add {len(documents_to_add)} chunks, Remove {len(ids_to_remove)} chunks"
        )
        
        return documents_to_add, ids_to_remove
    
    def clear_cache(self, file_path: Path):
        """Xóa cache của file (khi file bị xóa)."""
        file_path_str = str(file_path.absolute())
        if file_path_str in self.file_cache:
            del self.file_cache[file_path_str]
            logger.info(f"[INCREMENTAL] Đã xóa cache cho {file_path.name}")


# ============================================================
# INTEGRATION VỚI SYNC SERVICE
# ============================================================

class IncrementalSyncService:
    """
    Sync Service với Incremental Indexing.
    Chỉ index phần thay đổi thay vì toàn bộ file.
    """
    
    def __init__(self, vector_store):
        from src.core.sync_service import ManifestDB
        from src.core.data_loader import DataLoader
        
        self.manifest_db = ManifestDB()
        self.data_loader = DataLoader()
        self.vector_store = vector_store
        self.storage_context = vector_store.get_storage_context()
        
        # TÍNH NĂNG MỚI: Incremental Indexer
        self.incremental_indexer = IncrementalIndexer()
        
        from llama_index.core import VectorStoreIndex
        try:
            self.index = VectorStoreIndex.from_vector_store(
                vector_store=vector_store.get_vector_store(),
                storage_context=self.storage_context,
                embed_model=vector_store.embed_model
            )
        except:
            self.index = None
    
    def handle_file_change_incremental(self, file_path: Path):
        """
        Xử lý thay đổi file với incremental indexing.
        
        Workflow:
        1. Đọc nội dung mới
        2. Detect changes (diff)
        3. Chỉ index chunks thay đổi
        4. Update manifest
        """
        if not file_path.is_file():
            return
        
        file_path_str = str(file_path.absolute())
        
        # Đọc nội dung mới
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                new_content = f.read()
        except Exception as e:
            logger.error(f"[INCREMENTAL] Không thể đọc file {file_path.name}: {e}")
            return
        
        # Detect changes
        changes = self.incremental_indexer.detect_changes(file_path, new_content)
        
        # Nếu không có thay đổi
        if not changes['added'] and not changes['removed']:
            logger.info(f"[INCREMENTAL] File {file_path.name} không có thay đổi. Bỏ qua.")
            return
        
        # Tạo documents cho phần thay đổi
        docs_to_add, ids_to_remove = self.incremental_indexer.create_incremental_documents(
            file_path, new_content, changes
        )
        
        # Xóa chunks cũ
        if ids_to_remove:
            logger.info(f"[INCREMENTAL] Xóa {len(ids_to_remove)} chunks cũ...")
            self._delete_chunks_by_ids(ids_to_remove)
        
        # Thêm chunks mới
        if docs_to_add:
            logger.info(f"[INCREMENTAL] Thêm {len(docs_to_add)} chunks mới...")
            self._add_documents(docs_to_add)
        
        # Update manifest
        from src.core.sync_service import calculate_sha256
        new_hash = calculate_sha256(file_path)
        self.manifest_db.update_hash(file_path_str, new_hash)
        
        logger.info(f"[INCREMENTAL] Hoàn tất incremental update cho {file_path.name}")
    
    def _delete_chunks_by_ids(self, chunk_ids: List[str]):
        """Xóa chunks theo IDs."""
        if not self.index:
            return
        
        for chunk_id in chunk_ids:
            try:
                self.index.delete_ref_doc(chunk_id, delete_from_docstore=True)
            except Exception as e:
                logger.debug(f"[INCREMENTAL] Không thể xóa chunk {chunk_id}: {e}")
    
    def _add_documents(self, documents: List[Document]):
        """Thêm documents mới."""
        if not self.index:
            self.index = VectorStoreIndex.from_documents(
                documents,
                storage_context=self.storage_context,
                embed_model=self.vector_store.embed_model
            )
        else:
            for doc in documents:
                self.index.insert(doc)
        
        # Persist
        self.storage_context.persist(persist_dir=str(self.vector_store.db_path))


# ============================================================
# TEST
# ============================================================

if __name__ == "__main__":
    print("Testing Incremental Indexing...")
    
    indexer = IncrementalIndexer()
    
    # Test case: Sửa đoạn giữa file
    old_content = """
    This is line 1.
    This is line 2.
    This is line 3.
    This is line 4.
    """
    
    new_content = """
    This is line 1.
    MODIFIED LINE 2.
    This is line 3.
    This is line 4.
    """
    
    from pathlib import Path
    test_file = Path("test_incremental.txt")
    
    # Lần đầu
    changes1 = indexer.detect_changes(test_file, old_content)
    print(f"First index: {changes1}")
    
    # Lần 2: Sửa đổi
    changes2 = indexer.detect_changes(test_file, new_content)
    print(f"After modification: {changes2}")
    print(f"✅ Chỉ {len(changes2['added'])} chunks bị ảnh hưởng!")