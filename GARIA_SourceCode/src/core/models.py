import logging
import os
from typing import Optional

# --- CORE IMPORTS ---
# Các thành phần cốt lõi của LlamaIndex (Luôn tồn tại)
from llama_index.core import Settings
from llama_index.core.embeddings import MockEmbedding
from llama_index.core.llms import MockLLM

# --- SAFE IMPORTS (CHỐNG SẬP) ---
# Thử import Gemini
try:
    from llama_index.llms.gemini import Gemini
    HAS_GEMINI = True
except ImportError:
    Gemini = None
    HAS_GEMINI = False

# Thử import OpenRouter (OpenAILike)
try:
    from llama_index.llms.openai_like import OpenAILike
    HAS_OPENROUTER = True
except ImportError:
    OpenAILike = None
    HAS_OPENROUTER = False

# Thử import HuggingFace Embedding
try:
    from llama_index.embeddings.huggingface import HuggingFaceEmbedding
    HAS_HF_EMBED = True
except ImportError:
    HuggingFaceEmbedding = None
    HAS_HF_EMBED = False

# Import Config
from src.core.config import (
    GOOGLE_API_KEY, 
    OPENROUTER_API_KEY, 
    EMBEDDING_MODEL_NAME,
    EMBEDDING_DEVICE,
    DEFAULT_LLM_PROVIDER
)

logger = logging.getLogger(__name__)

def get_gemini_llm(temperature: float = 0.3):
    """
    Khởi tạo Google Gemini Model (Primary)
    """
    if not HAS_GEMINI:
        logger.error("❌ Thư viện Gemini chưa cài (pip install llama-index-llms-gemini). Dùng MockLLM.")
        return MockLLM()

    if not GOOGLE_API_KEY:
        logger.error("❌ Thiếu GOOGLE_API_KEY. Dùng MockLLM.")
        return MockLLM()

    # Cấu hình Model mới nhất (Gemini 2.5 Flash hoặc 1.5 Flash)
    model_name = "models/gemini-2.5-flash" 
    
    logger.info(f"🚀 Initializing GEMINI: {model_name} (Temp: {temperature})")
    try:
        return Gemini(
            model=model_name,
            api_key=GOOGLE_API_KEY,
            temperature=temperature,
            max_tokens=8192,
            # Context window khổng lồ của Gemini
            context_window=1000000 
        )
    except Exception as e:
        logger.error(f"❌ Lỗi Init Gemini: {e}")
        return MockLLM()

def get_openrouter_llm(temperature: float = 0.3):
    """
    Khởi tạo OpenRouter Model (Backup/Failover)
    """
    if not HAS_OPENROUTER:
        # Quan trọng: Không crash, chỉ log warning
        logger.warning("⚠️ OpenRouter (OpenAILike) chưa cài đặt. Chế độ Backup tạm tắt.")
        return MockLLM()

    if not OPENROUTER_API_KEY:
        logger.warning("⚠️ Thiếu OPENROUTER_API_KEY.")
        return MockLLM()

    target_model = "xiaomi/mimo-v2-flash:free"
    logger.info(f"🚀 Initializing OPENROUTER: {target_model}")
    
    try:
        return OpenAILike(
            model=target_model,
            api_base="https://openrouter.ai/api/v1",
            api_key=OPENROUTER_API_KEY,
            is_chat_model=True,
            temperature=temperature,
            max_tokens=4096,
            timeout=60.0
        )
    except Exception as e:
        logger.error(f"❌ Lỗi Init OpenRouter: {e}")
        return MockLLM()

def get_embed_model():
    """
    Khởi tạo Embedding Model (HuggingFace)
    """
    if not HAS_HF_EMBED:
        logger.warning("⚠️ HuggingFace Embedding chưa cài. Dùng MockEmbedding (Không tìm kiếm được).")
        return MockEmbedding(embed_dim=384)

    logger.info(f"📥 Loading Embedding: {EMBEDDING_MODEL_NAME}")
    try:
        return HuggingFaceEmbedding(
            model_name=EMBEDDING_MODEL_NAME,
            device=EMBEDDING_DEVICE,
            cache_folder="./models_cache", # Cache để lần sau load nhanh hơn
            trust_remote_code=True
        )
    except Exception as e:
        logger.error(f"❌ Lỗi Embedding: {e}")
        return MockEmbedding(embed_dim=384)

def get_llm(provider=None, temperature=0.3):
    """
    Factory function: Tự động chọn Provider và xử lý lỗi
    """
    if not provider:
        provider = DEFAULT_LLM_PROVIDER
        
    provider = provider.lower().strip()
    
    try:
        if provider == "gemini":
            return get_gemini_llm(temperature)
        elif provider == "openrouter":
            return get_openrouter_llm(temperature)
        else:
            return get_gemini_llm(temperature)
            
    except Exception as e:
        logger.error(f"❌ CRITICAL ERROR initializing LLM ({provider}): {e}")
        # Failover Logic (Cố gắng cứu vãn tình thế)
        if provider == "gemini":
             logger.info("🔄 Thử chuyển sang OpenRouter...")
             return get_openrouter_llm(temperature)
        return MockLLM()