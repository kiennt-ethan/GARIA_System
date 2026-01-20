import asyncio
import logging
from llama_index.core.llms import LLM

# Import các factory function
from src.core.models import get_llm, get_gemini_llm, get_openrouter_llm
from src.core.config import DEFAULT_LLM_PROVIDER

logger = logging.getLogger(__name__)

# 👇 CLASS CHỨA KẾT QUẢ
class SmartResponse:
    def __init__(self, text: str, provider: str):
        self.text = text
        self.provider = provider

class LLMClientWrapper:
    """
    SMART WRAPPER:
    - Quản lý việc gọi AI.
    - Tự động chuyển đổi (Failover) giữa Gemini và OpenRouter.
    """
    def __init__(self, temperature=0.2):
        self.temperature = temperature
        self.primary_provider = DEFAULT_LLM_PROVIDER.lower().strip()
        self.provider = self.primary_provider # Biến public để bên ngoài đọc
        
        try:
            # Model chính (Gemini hoặc OpenRouter)
            self.model = get_llm(temperature=temperature)
            logger.info(f"✅ LLM Client initialized. Primary: {self.primary_provider.upper()}")
        except Exception as e:
            logger.error(f"❌ Error init Primary LLM: {e}")
            self.model = None

        self.semaphore = asyncio.Semaphore(2)

    # 👇 [FIX CHO AGENT] Proxy thuộc tính metadata để ReActAgent đọc được context window
    @property
    def metadata(self):
        if self.model:
            return self.model.metadata
        return None

    async def _get_backup_model(self):
        """Tạo model dự phòng nóng"""
        try:
            if self.primary_provider == "gemini":
                logger.info("🔄 Activating Backup: OPENROUTER...")
                return get_openrouter_llm(self.temperature)
            else:
                logger.info("🔄 Activating Backup: GEMINI...")
                return get_gemini_llm(self.temperature)
        except Exception as e:
            logger.error(f"❌ Failed to init Backup LLM: {e}")
            return None

    async def complete_async(self, prompt: str, retries=3) -> SmartResponse:
        """
        Hàm xử lý chính. Trả về SmartResponse (text + provider).
        """
        if not self.model:
            return SmartResponse("⚠️ LỖI: Không có Model nào sẵn sàng.", "SYSTEM")

        async with self.semaphore:
            # =================================================
            # CHIẾN THUẬT 1: THỬ MODEL CHÍNH
            # =================================================
            try:
                response = await self.model.acomplete(prompt)
                
                return SmartResponse(
                    text=response.text,
                    provider=self.primary_provider.upper()
                )

            except Exception as e:
                error_msg = str(e).lower()
                is_rate_limit = any(x in error_msg for x in ["429", "resourceexhausted", "quota", "rate limit"])

                # =================================================
                # CHIẾN THUẬT 2: KÍCH HOẠT BACKUP (FAILOVER)
                # =================================================
                if is_rate_limit:
                    logger.warning(f"⚠️ {self.primary_provider.upper()} QUÁ TẢI (429). ĐANG GỌI VIỆN BINH...")
                    
                    backup_model = await self._get_backup_model()
                    if backup_model:
                        try:
                            response = await backup_model.acomplete(prompt)
                            fallback_name = "OPENROUTER" if self.primary_provider == "gemini" else "GEMINI"
                            
                            logger.info(f"✅ Cứu hộ thành công bởi: {fallback_name}")
                            return SmartResponse(
                                text=response.text, 
                                provider=fallback_name
                            )
                        except Exception as backup_error:
                            logger.error(f"❌ Backup thất bại: {backup_error}")
                
                # =================================================
                # CHIẾN THUẬT 3: BÁO LỖI
                # =================================================
                logger.error(f"❌ Lỗi xử lý chính ({self.primary_provider}): {e}")
                return SmartResponse(f"⚠️ Hệ thống gặp lỗi: {str(e)[:100]}...", "ERROR")

# Alias
def get_optimized_llm_client(temperature=0.3):
    return LLMClientWrapper(temperature=temperature)