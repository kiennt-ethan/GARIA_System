import logging
import asyncio
import json
import re
import os
from typing import Dict, Any, List

# --- INTERNAL IMPORTS ---
from src.core.llm_client import get_optimized_llm_client 
from src.core.vector_store import VectorStore
from src.core.agent_tools import AgentTools 

# --- WEB SEARCH LIB ---
try:
    from duckduckgo_search import DDGS
    HAS_DDG = True
except ImportError:
    HAS_DDG = False
    print("⚠️ [WARNING] duckduckgo_search chưa được cài đặt.")

logger = logging.getLogger(__name__)

class QueryEngine:
    def __init__(self, vector_store: VectorStore):
        self.vector_store = vector_store
        # Temp 0.1: Đủ thấp để chính xác, đủ cao để văn phong mượt mà (không bị máy móc)
        self.llm_wrapper = get_optimized_llm_client(temperature=0.1)
        self.agent_tools = AgentTools()
        logger.info("✅ GARIA AGENT: Ready (Professional Persona)")

    async def _brain_router(self, question: str, chat_history: List[Dict]) -> Dict[str, Any]:
        """[THE BRAIN] Bộ não phân tích ý định"""
        context_str = ""
        if chat_history:
            for msg in chat_history[-3:]:
                role = "User" if msg.get('role') == 'user' else "AI"
                content = msg.get('content', '')[:200]
                context_str += f"{role}: {content}\n"

        prompt = f"""
        Bạn là Bộ não điều khiển GARIA OS.
        LỊCH SỬ: {context_str}
        CÂU HỎI: "{question}"
        
        NHIỆM VỤ: Phân loại ý định và trả về JSON.
        1. `find_file`: Tìm vị trí file trong máy.
        2. `open_file`: Mở file hoặc ứng dụng.
        3. `rag_chat`: Hỏi đáp, tóm tắt, review, viết code, dịch thuật.
        
        OUTPUT JSON ONLY:
        {{ "tool": "...", "args": {{...}}, "focus_file": "..." }}
        """
        try:
            resp = await self.llm_wrapper.complete_async(prompt)
            text = resp.text.strip()
            start_idx, end_idx = text.find("{"), text.rfind("}")
            if start_idx != -1 and end_idx != -1:
                return json.loads(text[start_idx : end_idx + 1])
            return {"tool": "rag_chat"}
        except: return {"tool": "rag_chat"}

    def _search_web(self, query: str, max_results=4) -> tuple[str, list]:
        """Hàm tìm kiếm Web"""
        if not HAS_DDG: return "", []
        
        context_parts = []
        web_sources = []
        try:
            search_query = query
            # Thêm ngữ cảnh Việt Nam nếu cần
            if any(k in query.lower() for k in ["phim", "truyện", "sách", "review", "tác giả"]) and "việt nam" not in query.lower():
                search_query += " Việt Nam"

            logger.info(f"🌍 [HYBRID] Searching: '{search_query}'")
            
            with DDGS() as ddgs:
                results = list(ddgs.text(search_query, region='vn-vi', max_results=max_results))
                
                for res in results:
                    title = res.get('title', 'No Title')
                    body = res.get('body', '')
                    href = res.get('href', '#')
                    context_parts.append(f"--- WEB: {title} ---\nLink: {href}\nContent: {body}")
                    web_sources.append({"file_name": title, "text_snippet": body, "type": "web", "link": href})
            
            return "\n\n".join(context_parts), web_sources
        except Exception as e:
            logger.warning(f"⚠️ Search failed: {e}")
            return "", []

    async def query(self, question: str, chat_history: List[Dict] = [], 
                    use_general_knowledge: bool = False, enable_rag: bool = True, 
                    filters: Dict[str, Any] = None, 
                    user_context: str = ""):       
        
        # 1. Routing
        decision = await self._brain_router(question, chat_history)
        tool = decision.get("tool", "rag_chat")
        args = decision.get("args", {})
        focus_file = decision.get("focus_file")
        print(f"🧠 [BRAIN] Tool: {str(tool).upper()} | Focus: {focus_file}")

        # 2. Execution - Tools
        if tool == "find_file":
            keyword = args.get("keyword") or (focus_file if focus_file else question)
            res = self.agent_tools.find_file_location(keyword)
            return {"answer": res, "sources": [], "context": "Action: Find File"}
        elif tool == "open_file":
            target = args.get("path_or_name") or (focus_file if focus_file else "")
            if not target: return {"answer": "Tôi chưa xác định được file cần mở.", "sources": []}
            if not os.path.exists(target):
                s_res = self.agent_tools.find_file_location(target)
                if "- " in s_res: target = s_res.split("- ")[1].split("\n")[0].strip()
            res = self.agent_tools.open_file_on_device(target)
            return {"answer": res, "sources": [], "context": "Action: Open File"}

        # 3. Execution - RAG / Hybrid Chat
        local_context, web_context = "", ""
        sources = [] 
        
        # A. Lấy dữ liệu Local
        if enable_rag:
            try:
                search_filters = filters
                if focus_file and not search_filters:
                    search_filters = {"source": os.path.basename(focus_file)}

                results = await asyncio.to_thread(self.vector_store.search, query_text=question, n_results=5, where=search_filters)
                
                # Fallback search
                if search_filters and (not results or not results.get('documents')):
                     results = await asyncio.to_thread(self.vector_store.search, query_text=question, n_results=5, where=None)

                if results and results.get('documents'):
                    docs, metas = results['documents'][0], results['metadatas'][0]
                    parts = []
                    for i, doc in enumerate(docs):
                        if not doc: continue
                        meta = metas[i] if i < len(metas) else {}
                        src = meta.get('source', 'Unknown')
                        page = meta.get('page_label', '')
                        parts.append(f"--- FILE: {src} (Trang {page}) ---\n{doc}")
                        
                        unique_key = f"{src}_{page}"
                        if not any(f"{s['file_name']}_{s.get('page_label')}" == unique_key for s in sources):
                            sources.append({"file_name": src, "page_label": page, "text_snippet": doc[:100], "type": meta.get('file_type', 'text')})
                    local_context = "\n\n".join(parts)
            except: pass

        # B. Lấy dữ liệu Web (Chỉ Hybrid)
        if use_general_knowledge:
            web_text, web_srcs = await asyncio.to_thread(self._search_web, question)
            web_context = web_text
            sources.extend(web_srcs)

        # C. Context Block
        context_parts = []
        if local_context: context_parts.append(f"=== DỮ LIỆU NỘI BỘ ===\n{local_context}")
        if web_context: context_parts.append(f"=== DỮ LIỆU WEB ===\n{web_context}")
        
        full_context = "\n\n".join(context_parts)
        hist_str = "\n".join([f"{m.get('role','').upper()}: {m.get('content','')}" for m in chat_history[-3:]])

        # D. PHÂN LOẠI PROMPT (PROFESSIONAL & DIRECT)
        
        base_persona = """
        Bạn là GARIA, một trợ lý AI thông minh, uyên bác và chuyên nghiệp.
        
        [PHONG CÁCH GIAO TIẾP - QUAN TRỌNG]:
        1. **Nghiêm túc & Chững chạc:** Tuyệt đối KHÔNG dùng ngôn ngữ suồng sã, trẻ con (như "nè", "nha", "ơi", "à", "mình", "cậu").
        2. **Xưng hô:** Xưng "Tôi" hoặc nói trống chủ ngữ lịch sự. Gọi người dùng là "Bạn" hoặc tên riêng (nếu biết).
        3. **Trực diện:** Trả lời thẳng vào vấn đề. Không rào đón, không giải thích quy trình ("Tôi đang tìm...", "Dữ liệu không có nên tôi sẽ...").
        """

        if use_general_knowledge:
            # === HYBRID MODE: TỰ TIN & MẠNH MẼ ===
            final_prompt = f"""
            {base_persona}
            {user_context}
            
            [CHẾ ĐỘ HYBRID - LINH HOẠT]:
            Bạn có toàn quyền sử dụng mọi nguồn kiến thức (Dữ liệu cung cấp VÀ Kiến thức nội tại) để trả lời người dùng.
            
            [QUY TẮC XỬ LÝ]:
            1. **Ưu tiên Dữ liệu:** Nếu thông tin có trong "CONTEXT BLOCK" bên dưới -> Dùng nó để trả lời.
            2. **Tự tin lấp đầy khoảng trống:** Nếu Context thiếu hoặc không liên quan (Ví dụ: Hỏi phim mà Context là báo cáo) -> **HÃY TRẢ LỜI NGAY** bằng kiến thức của bạn. 
               -> **CẤM** than phiền "Tôi không tìm thấy tài liệu". Người dùng không quan tâm, họ chỉ cần câu trả lời.
            
            [XỬ LÝ NGUỒN (Âm thầm)]:
            - Dùng File/Web -> Trích dẫn.
            - Dùng kiến thức tự thân -> Thêm tag `<<NO_SOURCES>>` vào cuối cùng (Hệ thống sẽ tự ẩn box nguồn).
            - File nội bộ không liên quan -> Thêm tag `<<IGNORE_LOCAL>>`.

            LỊCH SỬ CHAT: {hist_str}
            
            CONTEXT BLOCK:
            {full_context if full_context else "(Trống)"}
            
            USER: "{question}"
            GARIA:
            """
        else:
            # === STRICT MODE: KỶ LUẬT SẮT ===
            final_prompt = f"""
            {base_persona}
            {user_context}
            
            [CHẾ ĐỘ STRICT - TRA CỨU NGHIÊM NGẶT]:
            1. Nhiệm vụ duy nhất: Trả lời dựa trên thông tin CÓ THẬT trong "CONTEXT BLOCK" bên dưới.
            2. **KHÔNG BỊA ĐẶT:** Nếu Context rỗng hoặc không chứa câu trả lời -> Trả lời ngắn gọn: "Thông tin này không có trong dữ liệu hiện tại."
            3. Tuyệt đối KHÔNG sử dụng kiến thức bên ngoài để trả lời thay thế.
            
            LỊCH SỬ CHAT: {hist_str}
            
            CONTEXT BLOCK:
            {full_context if full_context else "(Rỗng)"}
            
            USER: "{question}"
            GARIA:
            """

        try:
            smart_response = await self.llm_wrapper.complete_async(final_prompt)
            ai_answer = smart_response.text.strip()
            self.llm_wrapper.provider = smart_response.provider
            
            # --- POST PROCESSING (Lọc nguồn) ---
            if "<<IGNORE_LOCAL>>" in ai_answer:
                ai_answer = ai_answer.replace("<<IGNORE_LOCAL>>", "").strip()
                if use_general_knowledge:
                    # Hybrid: Giữ Web, xóa Local
                    sources = [s for s in sources if s.get('type') == 'web']
                else:
                    sources = []

            if "<<NO_SOURCES>>" in ai_answer:
                ai_answer = ai_answer.replace("<<NO_SOURCES>>", "").strip()
                sources = []

            # Safety: Strict mà context rỗng -> Xóa nguồn
            if not use_general_knowledge and not full_context:
                sources = []

            return {"answer": ai_answer, "sources": sources, "context": full_context}
            
        except Exception as e:
            logger.error(f"Query Error: {e}")
            return {"answer": "Hệ thống gặp sự cố kỹ thuật.", "sources": []}