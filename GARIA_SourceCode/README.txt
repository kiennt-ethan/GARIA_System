ĐỒ ÁN II (MI3390)
Tên đề tài: Trợ lý ảo thông minh GARIA (Generative AI Retrieval-Augmented Intelligent Assistant)
Sinh viên: Nguyễn Trung Kiên - 20227180
GVHD: TS. Lê Văn Tứ
---------------------------------------------------------

TÀI LIỆU HƯỚNG DẪN CÀI ĐẶT VÀ CHẠY TỪ MÃ NGUỒN (SOURCE CODE)

I. YÊU CẦU HỆ THỐNG (PREREQUISITES)
-----------------------------------
Để chạy được project này từ mã nguồn, máy tính cần cài đặt sẵn:
1. Python: Phiên bản 3.10 hoặc 3.11 (Khuyến nghị 3.10.x).
2. Node.js: Phiên bản 18 trở lên (Để chạy Frontend ReactJS).
3. Git (Tùy chọn).

II. CẤU TRÚC THƯ MỤC
--------------------
- backend/: Chứa mã nguồn server Python (FastAPI, LlamaIndex, LangChain).
- frontend/: Chứa mã nguồn giao diện (ReactJS + Vite).
- requirements.txt: Danh sách các thư viện Python cần thiết.

III. HƯỚNG DẪN CÀI ĐẶT (SETUP GUIDE)
------------------------------------

BƯỚC 1: CÀI ĐẶT BACKEND (SERVER)
1. Mở Terminal (CMD hoặc PowerShell) tại thư mục "backend".
2. Tạo môi trường ảo (Virtual Environment) để tránh xung đột thư viện:
   > python -m venv venv
3. Kích hoạt môi trường ảo:
   - Windows: > venv\Scripts\activate
   - macOS/Linux: > source venv/bin/activate
4. Cài đặt các thư viện phụ thuộc:
   > pip install -r ../requirements.txt
   (Hoặc: pip install -r requirements.txt nếu file nằm trong folder backend)
5. Cấu hình biến môi trường ".env":
   - Vui lòng điền Key Google Gemini vào dòng GEMINI_API_KEY=... và/hoặc Key OpenRouter vào dòng OPENROUTER_MODEL_NAME=...

BƯỚC 2: CÀI ĐẶT FRONTEND (CLIENT)
1. Mở một Terminal mới tại thư mục "frontend".
2. Cài đặt các gói Node_modules (do đã được loại bỏ để giảm dung lượng):
   > npm install

IV. HƯỚNG DẪN CHẠY ỨNG DỤNG (RUNNING)
-------------------------------------

CÁCH 1: CHẠY CHẾ ĐỘ PHÁT TRIỂN (DEVELOPMENT MODE - Khuyến nghị để chấm code)
Cần chạy song song 2 Terminal:

1. Terminal 1 (Backend):
   > python main.py
   -> Server sẽ khởi động tại: http://127.0.0.1:8000

2. Terminal 2 (Frontend):
   > npm run dev
   -> Giao diện sẽ khởi động tại: http://localhost:5173

CÁCH 2: CHẠY CHẾ ĐỘ PRODUCTION (Đã build sẵn)
Nếu trong thư mục "backend" đã có sẵn thư mục "static" (chứa bản build frontend), người dùng chỉ cần chạy bước Backend. Server Python sẽ tự động phục vụ cả giao diện Web.
   > python main.py
   -> Truy cập: http://127.0.0.1:8000

V. LƯU Ý QUAN TRỌNG
-------------------
1. Model AI:
   - Trong lần chạy đầu tiên, nếu chưa có thư mục "models" offline, hệ thống sẽ tự động tải model "all-MiniLM-L6-v2" từ HuggingFace. Vui lòng giữ kết nối Internet.
   
2. Dữ liệu (Database):
   - Thư mục "db" (ChromaDB) chứa dữ liệu vector đã được làm sạch.
   - Khi upload file mới, hệ thống sẽ tự động index và lưu vào đây.

3. Hỗ trợ:
   - Nếu gặp lỗi "ModuleNotFoundError", vui lòng kiểm tra lại bước kích hoạt 'venv' và cài đặt 'requirements.txt'.

------------------------------------------------------------------
Xin cảm ơn bạn đã dành thời gian quan tâm tới dự án.