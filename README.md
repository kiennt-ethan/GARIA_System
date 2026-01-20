<div align="center">

# 🌌 GARIA SYSTEM
### Generative AI Retrieval-Augmented Intelligent Assistant

<p>
  <b>Trợ lý ảo quản lý tri thức cá nhân dựa trên kiến trúc Hybrid RAG</b><br>
  <i>Biến máy tính cá nhân thành "Bộ não thứ hai" – Bảo mật, Thông minh và Chủ động</i>
</p>

<a href="https://www.python.org/">
  <img src="https://img.shields.io/badge/Backend-Python%203.10-3776AB?style=for-the-badge&logo=python&logoColor=white">
</a>
<a href="https://reactjs.org/">
  <img src="https://img.shields.io/badge/Frontend-ReactJS-61DAFB?style=for-the-badge&logo=react&logoColor=black">
</a>
<a href="https://fastapi.tiangolo.com/">
  <img src="https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white">
</a>
<a href="#">
  <img src="https://img.shields.io/badge/AI-Hybrid%20RAG-FF4B4B?style=for-the-badge">
</a>
<a href="#">
  <img src="https://img.shields.io/badge/Status-Completed-success?style=for-the-badge">
</a>

</div>

---

## 📖 Giới thiệu (Introduction)

**GARIA** là đề tài **Đồ án II (MI3390)** – ngành *Hệ thống thông tin quản lý*,  
**Đại học Bách Khoa Hà Nội**, tập trung giải quyết bài toán **Quản lý tri thức cá nhân (Personal Knowledge Management – PKM)** trong bối cảnh bùng nổ dữ liệu.

Khác với các chatbot online, GARIA hoạt động theo mô hình **Local-First**, chạy hoàn toàn trên máy người dùng nhằm đảm bảo **quyền riêng tư tuyệt đối**.  
Hệ thống áp dụng kiến trúc **Hybrid RAG**, kết hợp:

- 🔎 Vector Search (ChromaDB)
- 🧠 Large Language Models (Gemini / OpenRouter)

→ Trả lời câu hỏi **dựa trên chính dữ liệu cá nhân** (PDF, Excel, Web) với **trích dẫn nguồn rõ ràng**, giảm thiểu ảo giác AI.

---

## ✨ Tính năng nổi bật

- 🧠 **Semantic Router** – Tự động phân loại truy vấn (Hỏi tài liệu / Hỏi Web / Lệnh hệ thống)
- 🛡️ **Strict Mode** – Chế độ trung thực tuyệt đối, loại bỏ hallucination
- 🤖 **AI Agent** – Điều khiển máy tính cục bộ (tìm & mở file)
- 📊 **Smart Parsing** – Phân tích Excel, OCR tài liệu scan

---

## 📂 Cấu trúc Repository

| Thư mục | Mô tả |
|------|------|
| **`📁 GARIA_Docs`** | 📄 Báo cáo đồ án toàn văn (`signed_20227180_NguyenTrungKien_DoAn2.pdf`) |
| **`📁 GARIA_Released`** | 🚀 Bản chạy ngay (Portable `.exe`, không cần cài đặt) |
| **`📁 GARIA_SourceCode`** | 💻 Mã nguồn sạch cho nhà phát triển |

---

## 🚀 Cài đặt & Sử dụng

### 👤 Người dùng phổ thông
1. Mở `GARIA_Released`
2. Chạy `GARIA_Assistant.exe`
3. Hệ thống tự khởi động Server và mở trình duyệt
4. *(Lần đầu chạy chờ 10–15s để load model AI)*

### 👨‍💻 Nhà phát triển

**Yêu cầu:** Python 3.10+, Node.js 18+

**Backend**

    cd GARIA_SourceCode/backend
    python -m venv venv
    venv\Scripts\activate
    pip install -r requirements.txt
    python main.py

**Frontend**

    cd GARIA_SourceCode/frontend
    npm install
    npm run dev

### 🔑 Cấu hình API Key (.env)
    # --- GOOGLE GEMINI (PRIMARY) ---
    GEMINI_API_KEY="AIzaSy..."

    # --- OPENROUTER (BACKUP) ---
    OPENROUTER_API_KEY="sk-or-..."
    OPENROUTER_MODEL_NAME="xiaomi/mimo-v2-flash:free"

    # --- SYSTEM ---
    DEFAULT_LLM_PROVIDER="gemini"
    # DEFAULT_LLM_PROVIDER="openrouter"
---
## 👨‍💻 Thông tin tác giả

**NGUYỄN TRUNG KIÊN (Ethan)** \
Sinh viên K67 – Hệ thống thông tin quản lý \
Khoa Toán - Tin, Đại học Bách Khoa Hà Nội 

📞 Phone: (+84) 934 213 799 \
📧 Email: kiennt.ethan@gmail.com \
🌐 Facebook: https://www.facebook.com/kiennt.ethan/ \
💼 LinkedIn: https://www.linkedin.com/in/kiennt-ethan/ \
🔗 Social: @kiennt.ethan

---
## 🎓 Lời cảm ơn

Em xin trân trọng cảm ơn TS. Lê Văn Tứ – Khoa Toán – Tin,
Đại học Bách Khoa Hà Nội, vì sự hướng dẫn tận tâm và những định hướng học thuật sâu sắc.

Đồng thời, xin tri ân sâu sắc tới các cán bộ giảng viên, gia đình và bạn bè đã hỗ trợ, phản biện và kiểm thử để GARIA đạt được độ hoàn thiện cao nhất.

<div align="center"> <i>Made with ❤️ and lots of ☕ by Ethan</i><br> © 2026 GARIA Project. All Rights Reserved. </div> 

