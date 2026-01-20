# File: src/utils/logger.py

import logging
import sys
from pathlib import Path

def get_logger(name: str) -> logging.Logger:
    """
    Tạo logger với format chuẩn cho project.
    
    Args:
        name: Tên module (__name__)
    
    Returns:
        Logger instance đã được cấu hình
    """
    logger = logging.getLogger(name)
    
    # Chỉ setup handler nếu logger chưa có handler (tránh duplicate)
    if not logger.handlers:
        logger.setLevel(logging.DEBUG)
        
        # Console Handler
        console_handler = logging.StreamHandler(sys.stdout)
        console_handler.setLevel(logging.INFO)
        
        # Format
        formatter = logging.Formatter(
            fmt='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S'
        )
        console_handler.setFormatter(formatter)
        
        logger.addHandler(console_handler)
        
        # File Handler (Optional - Log vào file)
        log_dir = Path("logs")
        log_dir.mkdir(exist_ok=True)
        
        file_handler = logging.FileHandler(
            log_dir / "app.log",
            encoding='utf-8'
        )
        file_handler.setLevel(logging.DEBUG)
        file_handler.setFormatter(formatter)
        
        logger.addHandler(file_handler)
    
    return logger