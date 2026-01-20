import os
import time
import logging
from pathlib import Path
import google.generativeai as genai

# Import config mới
from src.core.config import GOOGLE_API_KEY, GEMINI_MODEL_NAME

logger = logging.getLogger(__name__)

class VoiceService:
    def __init__(self):
        """
        Dịch vụ chuyển đổi giọng nói thành văn bản sử dụng Gemini Pro/Flash 1.5.
        Lưu ý: Chỉ hoạt động nếu có GOOGLE_API_KEY.
        """
        if not GOOGLE_API_KEY:
            logger.warning("⚠️ Voice Service Disabled: Missing GOOGLE_API_KEY")
            self.model = None
            return

        try:
            genai.configure(api_key=GOOGLE_API_KEY)
            
            # Sử dụng model từ config (Ưu tiên Flash cho tốc độ)
            # Nếu model name chứa 'qwen' (đang dùng OpenRouter), fallback về gemini-1.5-flash
            target_model = GEMINI_MODEL_NAME
            if "gemini" not in target_model.lower():
                target_model = "models/gemini-1.5-flash"
                
            logger.info(f"🎙️ Voice Service khởi tạo với model: {target_model}")
            self.model = genai.GenerativeModel(target_model)
            
        except Exception as e:
            logger.error(f"❌ Lỗi khởi tạo Voice Service: {e}")
            self.model = None

    def transcribe_audio(self, file_path: Path) -> str:
        """
        Chuyển đổi file âm thanh thành văn bản
        """
        if not self.model:
            return "⚠️ Tính năng Voice không khả dụng (Thiếu Google API Key)."

        uploaded_file = None
        try:
            logger.info(f"🎙️ Đang gửi file âm thanh lên Gemini: {file_path.name}")
            
            # 1. Upload file
            # Detect mime type đơn giản
            mime_type = "audio/mp3"
            if file_path.suffix.lower() in ['.wav', '.x-wav']: mime_type = "audio/wav"
            elif file_path.suffix.lower() in ['.ogg']: mime_type = "audio/ogg"
            
            uploaded_file = genai.upload_file(path=file_path, mime_type=mime_type)
            
            # 2. Đợi file xử lý
            retry_count = 0
            while uploaded_file.state.name == "PROCESSING":
                if retry_count > 10: raise TimeoutError("File processing timeout")
                time.sleep(1)
                uploaded_file = genai.get_file(uploaded_file.name)
                retry_count += 1

            if uploaded_file.state.name == "FAILED":
                raise Exception("Gemini không thể xử lý file âm thanh này.")

            # 3. Gửi Prompt
            prompt = """
            Hãy nghe file âm thanh này và chép lại chính xác những gì người nói đang nói thành văn bản Tiếng Việt.
            Yêu cầu:
            1. Chỉ trả về nội dung văn bản thuần túy.
            2. Không thêm các câu dẫn dắt (như "Đây là nội dung...").
            3. Nếu là công thức Toán/Lý, hãy viết dạng LaTeX chuẩn (ví dụ: $x^2$).
            """

            # Gọi model
            response = self.model.generate_content([uploaded_file, prompt])
            result_text = response.text.strip()
            
            logger.info(f"✅ Transcribed: {result_text[:50]}...")
            return result_text

        except Exception as e:
            error_msg = str(e)
            if "429" in error_msg:
                logger.warning("⚠️ Voice Quota Exceeded (429)")
                return "Hệ thống đang quá tải (Rate Limit), vui lòng thử lại sau 1-2 phút."
            
            logger.error(f"❌ Lỗi Voice Service: {e}")
            return f"Lỗi nhận dạng giọng nói: {error_msg}"
            
        finally:
            # 4. Dọn dẹp file trên Cloud để tránh tốn dung lượng lưu trữ
            if uploaded_file:
                try:
                    genai.delete_file(uploaded_file.name)
                    logger.info("🗑️ Đã dọn dẹp file Audio trên Cloud.")
                except: pass