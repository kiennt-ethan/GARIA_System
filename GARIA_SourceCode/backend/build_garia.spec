# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all
import os

# -----------------------------------------------------------------------------
# 1. CẤU HÌNH CÁC THƯ VIỆN ẨN (HIDDEN IMPORTS)
# -----------------------------------------------------------------------------
hiddenimports = [
    'transformers.models.metaclip_2',
    'sentence_transformers',
    'tiktoken_ext.openai_public',
    'tiktoken_ext',
    'chromadb',
    'chromadb.telemetry.product.posthog',
    'chromadb.telemetry.product',
    'posthog',
    'onnxruntime',
    'sklearn.neighbors._typedefs',
    'sklearn.utils._cython_blas',
    'sklearn.neighbors._quad_tree',
    'sklearn.tree._utils',
    'uvicorn', # Cần thiết nếu chạy server
    'fastapi'
]

# -----------------------------------------------------------------------------
# 2. THU THẬP DỮ LIỆU (DATAS)
# -----------------------------------------------------------------------------
# Cấu trúc: ('đường_dẫn_thực_trên_máy', 'đường_dẫn_giả_lập_trong_exe')
datas = [
    ('static', 'static'),
    # QUAN TRỌNG: Copy thư mục models vào trong exe để không phải tải lại
    # Giả sử bạn đã tải model về thư mục 'models' nằm cùng cấp với file spec
    # Nếu chưa có thư mục này, dòng dưới sẽ gây lỗi build. Hãy tạo và tải model về trước.
    ('models', 'models') 
] 

binaries = []

def get_hooks(lib_name):
    try:
        tmp_ret = collect_all(lib_name)
        datas.extend(tmp_ret[0])
        binaries.extend(tmp_ret[1])
        hiddenimports.extend(tmp_ret[2])
    except Exception as e:
        print(f"⚠️ Cảnh báo: Không thể collect hook cho {lib_name}: {e}")

# Lấy full thư viện cần thiết
get_hooks('llama_index')
get_hooks('langchain')
get_hooks('sklearn')
get_hooks('pandas')
get_hooks('numpy')
get_hooks('chromadb')

block_cipher = None

# -----------------------------------------------------------------------------
# 3. CẤU HÌNH ANALYSIS
# -----------------------------------------------------------------------------
a = Analysis(
    ['main.py'], 
    pathex=[],
    binaries=binaries,
    datas=datas, 
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['llama_index.legacy', 'tkinter'], # Loại bỏ tkinter nếu không dùng GUI hệ thống
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)
pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

# -----------------------------------------------------------------------------
# 4. CẤU HÌNH FILE EXE
# -----------------------------------------------------------------------------
exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='GARIA_Assistant',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=True, # Giữ True để debug, khi ổn định thì chuyển False để ẩn cửa sổ đen
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon='static/favicon.ico' 
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='GARIA_Assistant',
)