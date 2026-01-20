import os
import hashlib
import pandas as pd
import requests
import time
import logging
import re
import fitz  # PyMuPDF
import google.generativeai as genai
from bs4 import BeautifulSoup
from collections import Counter
from datetime import datetime
from llama_index.core import Document
from llama_index.core.node_parser import SentenceSplitter

# Import Config
from src.core.config import (
    GOOGLE_API_KEY, 
    GEMINI_MODEL_NAME, 
    CHUNK_SIZE,
    CHUNK_OVERLAP
)

logger = logging.getLogger(__name__)

# --- CẤU HÌNH VISION API (SAFE MODE) ---
HAS_VISION_API = False
if GOOGLE_API_KEY:
    try:
        genai.configure(api_key=GOOGLE_API_KEY)
        HAS_VISION_API = True
    except Exception as e:
        logger.warning(f"⚠️ Không thể cấu hình Gemini Vision: {e}")

class AdvancedDataLoader:
    def __init__(self):
        self.seen_hashes = set()
        # Tăng chunk size lên một chút nếu làm việc với bảng biểu nhiều cột
        self.splitter = SentenceSplitter(chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)
        
        # Init Vision Model
        self.vision_model = None
        if HAS_VISION_API:
            try:
                # Ưu tiên Flash cho tác vụ OCR vì nhanh và rẻ
                vision_model_name = GEMINI_MODEL_NAME if "gemini" in GEMINI_MODEL_NAME else "models/gemini-1.5-flash"
                logger.info(f"👁️ Data Loader Vision Model: {vision_model_name}")
                self.vision_model = genai.GenerativeModel(vision_model_name)
            except Exception as e:
                logger.error(f"❌ Lỗi init Vision Model: {e}")

    # =========================================================================
    # CORE PIPELINE
    # =========================================================================
    def load_data(self, data_path, web_urls=None):
        documents = []
        self.seen_hashes.clear()
        
        # 1. Scan Local Files
        if os.path.exists(data_path):
            print(f"📂 Đang quét thư mục: {data_path}")
            all_files = []
            for root, dirs, files in os.walk(data_path):
                for filename in files:
                    if not filename.startswith('~$') and not filename.startswith('.'):
                        all_files.append(os.path.join(root, filename))

            for file_path in all_files:
                docs = self._process_file(file_path)
                documents.extend(docs)
        
        # 2. Scan Web
        if web_urls:
            print(f"🌐 Đang cào dữ liệu Web ({len(web_urls)} URLs)...")
            for url in web_urls:
                docs = self._crawl_website(url)
                documents.extend(docs)

        print(f"✅ TỔNG KẾT: Đã tạo ra {len(documents)} chunks dữ liệu sạch.")
        return documents

    def _process_file(self, file_path):
        ext = file_path.split('.')[-1].lower()
        filename = os.path.basename(file_path)
        print(f"   ⚙️ Xử lý: {filename}...", end=" ")

        try:
            docs = []
            if ext == 'pdf':
                docs = self._read_pdf_smart(file_path)
            elif ext in ['xlsx', 'xls']:
                docs = self._read_excel_row_based(file_path) # <--- Logic mới
            elif ext == 'csv':
                docs = self._read_csv_row_based(file_path)   # <--- Logic mới
            elif ext in ['docx', 'doc']:
                docs = self._read_docx(file_path)
            elif ext == 'txt':
                docs = self._read_txt(file_path)
            
            return docs
        except Exception as e:
            print(f"❌ LỖI: {e}")
            return []

    # =========================================================================
    # UTILS: CLEANING & METADATA
    # =========================================================================
    def _clean_text(self, text: str) -> str:
        """Làm sạch văn bản: Xóa khoảng trắng thừa, ký tự rác"""
        if not text: return ""
        # Thay thế nhiều khoảng trắng, tab, xuống dòng thừa bằng 1 dấu cách/xuống dòng
        text = re.sub(r'[ \t]+', ' ', text) 
        text = re.sub(r'\n\s*\n', '\n\n', text) # Giữ tối đa 2 dòng trống liên tiếp
        # Xóa các ký tự điều khiển lạ
        text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)
        return text.strip()

    def _get_file_metadata(self, file_path):
        """Lấy thông tin file hệ thống"""
        try:
            stats = os.stat(file_path)
            return {
                "file_size": stats.st_size,
                "created_at": datetime.fromtimestamp(stats.st_ctime).isoformat(),
                "modified_at": datetime.fromtimestamp(stats.st_mtime).isoformat()
            }
        except:
            return {}

    # =========================================================================
    # 1. EXCEL/CSV ENGINE (ROW-BASED CHUNKING - PRO VERSION)
    # =========================================================================
    def _read_excel_row_based(self, path):
        """
        Đọc Excel theo từng dòng. Đảm bảo ngữ cảnh không bị cắt giữa chừng.
        Mỗi dòng sẽ có format: [Cột A]: Giá trị | [Cột B]: Giá trị
        """
        docs = []
        try:
            xls = pd.read_excel(path, sheet_name=None)
            file_meta = self._get_file_metadata(path)

            for sheet_name, df in xls.items():
                df = df.fillna("") # Thay NaN bằng chuỗi rỗng
                
                # Chuẩn hóa tên cột
                columns = [str(c).strip() for c in df.columns.tolist()]
                
                current_chunk_lines = []
                current_char_count = 0
                
                # Duyệt từng dòng
                for idx, row in df.iterrows():
                    # Tạo chuỗi đại diện cho dòng: "Môn: Toán | Phòng: D9-101"
                    row_parts = []
                    for col, val in zip(columns, row.values):
                        val_str = str(val).strip()
                        if val_str: # Chỉ lấy ô có dữ liệu
                            row_parts.append(f"{col}: {val_str}")
                    
                    if not row_parts: continue # Bỏ dòng trống
                    
                    row_text = " | ".join(row_parts)
                    
                    # Kiểm tra độ dài chunk
                    if current_char_count + len(row_text) > CHUNK_SIZE:
                        # Đóng gói chunk cũ
                        if current_chunk_lines:
                            full_text = "\n".join(current_chunk_lines)
                            meta = {
                                "source": os.path.basename(path),
                                "sheet_name": sheet_name,
                                "file_type": "excel",
                                "row_start": str(idx - len(current_chunk_lines)),
                                "row_end": str(idx),
                                **file_meta
                            }
                            doc = self._create_doc(full_text, meta)
                            if doc: docs.append(doc)
                        
                        # Reset
                        current_chunk_lines = []
                        current_char_count = 0
                    
                    current_chunk_lines.append(row_text)
                    current_char_count += len(row_text)
                
                # Xử lý phần dư cuối cùng
                if current_chunk_lines:
                    full_text = "\n".join(current_chunk_lines)
                    meta = {
                        "source": os.path.basename(path),
                        "sheet_name": sheet_name,
                        "file_type": "excel",
                        "is_last_chunk": True,
                        **file_meta
                    }
                    doc = self._create_doc(full_text, meta)
                    if doc: docs.append(doc)

            print("OK (Smart Row-Based)")
        except Exception as e:
            print(f"Err Excel: {e}")
        return docs

    def _read_csv_row_based(self, path):
        # Logic tương tự Excel nhưng cho CSV
        docs = []
        try:
            df = pd.read_csv(path).fillna("")
            file_meta = self._get_file_metadata(path)
            columns = [str(c).strip() for c in df.columns.tolist()]
            
            current_chunk_lines = []
            current_char_count = 0
            
            for idx, row in df.iterrows():
                row_parts = [f"{col}: {str(val).strip()}" for col, val in zip(columns, row.values) if str(val).strip()]
                if not row_parts: continue
                row_text = " | ".join(row_parts)
                
                if current_char_count + len(row_text) > CHUNK_SIZE:
                    full_text = "\n".join(current_chunk_lines)
                    meta = {"source": os.path.basename(path), "file_type": "csv", **file_meta}
                    doc = self._create_doc(full_text, meta)
                    if doc: docs.append(doc)
                    current_chunk_lines = []
                    current_char_count = 0
                
                current_chunk_lines.append(row_text)
                current_char_count += len(row_text)
            
            if current_chunk_lines:
                full_text = "\n".join(current_chunk_lines)
                meta = {"source": os.path.basename(path), "file_type": "csv", **file_meta}
                doc = self._create_doc(full_text, meta)
                if doc: docs.append(doc)
                
            print("OK (Smart CSV)")
        except: pass
        return docs

    # =========================================================================
    # 2. PDF ENGINE (SMART OCR + LAYOUT)
    # =========================================================================
    def _read_pdf_smart(self, path):
        full_text_pages = [] 
        try:
            doc = fitz.open(path)
        except Exception: return []
        
        file_meta = self._get_file_metadata(path)
        total_pages = len(doc)
        
        # --- HEADER DETECTION ---
        # Logic: Header thường lặp lại giống nhau ở đầu trang
        line_counter = Counter()
        temp_pages_text = []

        for page in doc:
            # sort=True giúp đọc theo thứ tự mắt người (trên->dưới, trái->phải)
            text = page.get_text("text", sort=True) 
            lines = [l.strip() for l in text.split('\n') if len(l.strip()) > 5]
            temp_pages_text.append(lines)
            line_counter.update(lines)

        # Nếu dòng nào xuất hiện > 40% số trang -> Coi là Header/Footer
        boilerplate_lines = set()
        if total_pages >= 5:
            threshold = total_pages * 0.4
            boilerplate_lines = {l for l, c in line_counter.items() if c > threshold}
            if boilerplate_lines:
                print(f"(Loc headers: {len(boilerplate_lines)})", end=" ")

        # --- PROCESS PAGES ---
        for i, page in enumerate(doc):
            text_raw = page.get_text("text", sort=True)
            clean_lines = []
            
            # 1. OCR Check (Nếu trang quá ít chữ)
            if len(text_raw.strip()) < 50:
                print(f"\n      [Trang {i+1}] Ít text -> Kích hoạt OCR...", end=" ")
                try:
                    pix = page.get_pixmap()
                    img_bytes = pix.tobytes("png")
                    ocr_text = self._ocr_with_gemini(img_bytes)
                    if ocr_text:
                        text_raw = f"[NỘI DUNG TỪ ẢNH/OCR - TRANG {i+1}]\n{ocr_text}"
                        print("OK", end=" ")
                    else:
                        print("Skip", end=" ")
                except: print("Err", end=" ")
                clean_lines = [text_raw] # OCR thì lấy hết
            else:
                # 2. Lọc Header
                raw_lines = text_raw.split('\n')
                for line in raw_lines:
                    l_strip = line.strip()
                    if not l_strip: continue
                    # Nếu dòng này là header phổ biến VÀ ngắn (<100 ký tự) -> Bỏ qua
                    if l_strip in boilerplate_lines and len(l_strip) < 100:
                        continue
                    clean_lines.append(l_strip)

            page_content = "\n".join(clean_lines)
            page_content = self._clean_text(page_content) # Vệ sinh lại lần cuối
            
            if page_content:
                full_text_pages.append(page_content)

        # --- CHUNKING ---
        docs = []
        for i, page_text in enumerate(full_text_pages):
            chunks = self.splitter.split_text(page_text)
            for chunk_idx, chunk_text in enumerate(chunks):
                meta = {
                    "source": os.path.basename(path),
                    "page_label": str(i + 1),
                    "chunk_index": str(chunk_idx),
                    "file_type": "pdf",
                    "is_geometry": any(k in chunk_text.lower() for k in ['hình', 'vẽ', 'tam giác', 'đường tròn', 'vuông góc']),
                    **file_meta
                }
                doc = self._create_doc(chunk_text, meta)
                if doc: docs.append(doc)
                
        print(f"OK ({len(docs)} chunks)")
        return docs

    def _ocr_with_gemini(self, image_bytes) -> str:
        """OCR bằng Gemini Vision"""
        if not self.vision_model: return ""
        try:
            image_blob = {'mime_type': 'image/png', 'data': image_bytes}
            prompt = "Transcribe text strictly. Convert Math/Physics formulas to LaTeX."
            
            for i in range(3):
                try:
                    response = self.vision_model.generate_content([image_blob, prompt])
                    return response.text.strip()
                except Exception as e:
                    if "429" in str(e) or "quota" in str(e).lower():
                        time.sleep(2 * (i + 1))
                        continue
                    return ""
            return ""
        except: return ""

    # =========================================================================
    # OTHER READERS
    # =========================================================================
    def _read_docx(self, path):
        try:
            from docx import Document as DocxDocument
            doc_file = DocxDocument(path)
            text = "\n".join([p.text for p in doc_file.paragraphs if p.text.strip()])
            text = self._clean_text(text)
            
            file_meta = self._get_file_metadata(path)
            chunks = self.splitter.split_text(text)
            
            docs = []
            for i, chunk in enumerate(chunks):
                meta = {"source": os.path.basename(path), "file_type": "docx", "chunk_index": str(i), **file_meta}
                doc = self._create_doc(chunk, meta)
                if doc: docs.append(doc)
            print("OK")
            return docs
        except: return []

    def _read_txt(self, path):
        try:
            with open(path, 'r', encoding='utf-8') as f: text = f.read()
            text = self._clean_text(text)
            chunks = self.splitter.split_text(text)
            file_meta = self._get_file_metadata(path)
            
            docs = []
            for i, chunk in enumerate(chunks):
                meta = {"source": os.path.basename(path), "file_type": "txt", "chunk_index": str(i), **file_meta}
                doc = self._create_doc(chunk, meta)
                if doc: docs.append(doc)
            print("OK")
            return docs
        except: return []

    def _crawl_website(self, url):
        try:
            response = requests.get(url, headers={'User-Agent': 'Mozilla/5.0'}, timeout=10)
            soup = BeautifulSoup(response.content, 'html.parser')
            title = soup.title.string if soup.title else url
            for tag in soup(["script", "style", "header", "footer", "nav", "iframe"]): tag.extract()
            
            text = soup.get_text(separator='\n')
            text = self._clean_text(text)
            chunks = self.splitter.split_text(text)
            
            docs = []
            for i, chunk in enumerate(chunks):
                meta = {"source": url, "title": title, "file_type": "web", "chunk_index": str(i)}
                doc = self._create_doc(chunk, meta)
                if doc: docs.append(doc)
            print(f"   Crawled: {url}")
            return docs
        except: return []

    def _create_doc(self, text, meta):
        if not text or len(text.strip()) < 5: return None
        # Hash text + source để tránh trùng lặp
        content_id = f"{text}_{meta.get('source', '')}"
        text_hash = hashlib.md5(content_id.encode('utf-8')).hexdigest()
        
        if text_hash in self.seen_hashes: return None
        self.seen_hashes.add(text_hash)
        
        return Document(text=text.strip(), metadata=meta)