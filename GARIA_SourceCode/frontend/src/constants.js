// src/constants.js

export const API_URL = 'http://localhost:8000/api';
export const APP_VERSION = "VERSION V7.0"; // Đã cập nhật theo yêu cầu
export const ALIEN_AVATAR = "https://yootek.vn/wp-content/uploads/2025/07/giao-su-tran-dai-nghia-1.jpg";

// Dữ liệu 12 Cung Hoàng Đạo (Tọa độ chòm sao giả lập để vẽ StarField)
export const ZODIAC_DATA = {
    Aries: { name: "Aries", vi: "Bạch Dương", quote: "I am the master of my fate.", icon: "♈", points: [{ x: 20, y: 50 }, { x: 40, y: 40 }, { x: 60, y: 35 }, { x: 80, y: 40 }] },
    Taurus: { name: "Taurus", vi: "Kim Ngưu", quote: "I build on solid ground.", icon: "♉", points: [{ x: 20, y: 50 }, { x: 40, y: 50 }, { x: 60, y: 30 }, { x: 60, y: 70 }, { x: 80, y: 50 }] },
    Gemini: { name: "Gemini", vi: "Song Tử", quote: "I think, therefore I am.", icon: "♊", points: [{ x: 30, y: 20 }, { x: 30, y: 80 }, { x: 70, y: 20 }, { x: 70, y: 80 }] },
    Cancer: { name: "Cancer", vi: "Cự Giải", quote: "I feel, therefore I exist.", icon: "♋", points: [{ x: 50, y: 50 }, { x: 30, y: 30 }, { x: 30, y: 70 }, { x: 70, y: 30 }, { x: 70, y: 70 }] },
    Leo: { name: "Leo", vi: "Sư Tử", quote: "I will.", icon: "♌", points: [{ x: 20, y: 50 }, { x: 40, y: 30 }, { x: 60, y: 30 }, { x: 80, y: 50 }, { x: 70, y: 70 }, { x: 30, y: 70 }] },
    Virgo: { name: "Virgo", vi: "Xử Nữ", quote: "I analyze.", icon: "♍", points: [{ x: 20, y: 50 }, { x: 50, y: 50 }, { x: 80, y: 20 }, { x: 50, y: 80 }, { x: 80, y: 80 }] },
    Libra: { name: "Libra", vi: "Thiên Bình", quote: "I balance.", icon: "♎", points: [{ x: 50, y: 20 }, { x: 20, y: 80 }, { x: 80, y: 80 }] },
    Scorpio: { name: "Scorpio", vi: "Bọ Cạp", quote: "I desire.", icon: "♏", points: [{ x: 20, y: 20 }, { x: 30, y: 30 }, { x: 40, y: 40 }, { x: 50, y: 50 }, { x: 50, y: 70 }, { x: 40, y: 80 }, { x: 70, y: 40 }, { x: 80, y: 30 }] },
    Sagittarius: { name: "Sagittarius", vi: "Nhân Mã", quote: "I see.", icon: "♐", points: [{ x: 20, y: 80 }, { x: 80, y: 20 }, { x: 50, y: 50 }, { x: 20, y: 20 }] },
    Capricorn: { name: "Capricorn", vi: "Ma Kết", quote: "I use.", icon: "♑", points: [{ x: 20, y: 20 }, { x: 50, y: 80 }, { x: 80, y: 20 }] },
    Aquarius: { name: "Aquarius", vi: "Bảo Bình", quote: "I know.", icon: "♒", points: [{ x: 20, y: 30 }, { x: 40, y: 50 }, { x: 60, y: 30 }, { x: 80, y: 50 }] },
    Pisces: { name: "Pisces", vi: "Song Ngư", quote: "I believe.", icon: "♓", points: [{ x: 20, y: 50 }, { x: 50, y: 50 }, { x: 80, y: 30 }, { x: 80, y: 70 }] },
};

// Cấu hình chòm sao mặc định (dùng để vẽ Visuals)
export const CONSTELLATIONS = {
    // Có thể thêm tọa độ các chòm sao khác nếu cần, mặc định dùng Scorpio
    Scorpio: [{ x: 20, y: 20 }, { x: 30, y: 30 }, { x: 40, y: 40 }, { x: 50, y: 50 }, { x: 50, y: 70 }, { x: 40, y: 80 }, { x: 70, y: 40 }, { x: 80, y: 30 }]
};

export const DEFAULT_USER = {
    name: "Giáo sư. Viện sĩ. TRẦN ĐẠI NGHĨA",
    title: "COMMANDER",
    dob: "1913-09-13",
    zodiac: ZODIAC_DATA.Scorpio,
    avatar: ALIEN_AVATAR
};

// Cấu hình Theme (Màu sắc & Hiệu ứng)
export const THEMES = {
    sol: { id: 'sol', name: 'Sol', type: 'dynamic', color: '#fbbf24', sec: '#f59e0b', bg: 'radial-gradient(circle at 50% 120%, #451a03, #000)', glass: 'rgba(251, 191, 36, 0.1)', effect: 'suction' },
    mercury: { id: 'mercury', name: 'Mercury', type: 'dark', color: '#a3a3a3', sec: '#525252', bg: 'radial-gradient(circle at 50% 120%, #262626, #000)', glass: 'rgba(163, 163, 163, 0.1)', effect: 'meteor' },
    venus: { id: 'venus', name: 'Venus', type: 'dark', color: '#facc15', sec: '#eab308', bg: 'radial-gradient(circle at 50% 120%, #854d0e, #000)', glass: 'rgba(250, 204, 21, 0.1)', effect: 'suction' },
    earth: { id: 'earth', name: 'Earth', type: 'dark', color: '#3b82f6', sec: '#10b981', bg: 'radial-gradient(circle at 50% 120%, #172554, #000)', glass: 'rgba(59, 130, 246, 0.1)', effect: 'meteor' },
    mars: { id: 'mars', name: 'Mars', type: 'dark', color: '#ef4444', sec: '#b91c1c', bg: 'radial-gradient(circle at 50% 120%, #450a0a, #000)', glass: 'rgba(239, 68, 68, 0.1)', effect: 'meteor' },
    jupiter: { id: 'jupiter', name: 'Jupiter', type: 'dark', color: '#d97706', sec: '#92400e', bg: 'radial-gradient(circle at 50% 120%, #431407, #000)', glass: 'rgba(217, 119, 6, 0.1)', effect: 'suction' },
    saturn: { id: 'saturn', name: 'Saturn', type: 'dark', color: '#eab308', sec: '#a16207', bg: 'radial-gradient(circle at 50% 120%, #422006, #000)', glass: 'rgba(234, 179, 8, 0.1)', effect: 'suction' },
    uranus: { id: 'uranus', name: 'Uranus', type: 'dark', color: '#22d3ee', sec: '#0891b2', bg: 'radial-gradient(circle at 50% 120%, #155e75, #000)', glass: 'rgba(34, 211, 238, 0.1)', effect: 'meteor' },
    neptune: { id: 'neptune', name: 'Neptune', type: 'dark', color: '#6366f1', sec: '#4338ca', bg: 'radial-gradient(circle at 50% 120%, #1e1b4b, #000)', glass: 'rgba(99, 102, 241, 0.1)', effect: 'meteor' },
};

export const TRANSLATIONS = {
    vi: {
        home: "TRANG CHỦ", ingest: "KHO DỮ LIỆU", oracle: "TRÒ CHUYỆN", settings: "TÙY CHỈNH", status: "TRẠNG THÁI", online: "ĐÃ KẾT NỐI", offline: "MẤT KẾT NỐI",
        data_path: "Đường dẫn dữ liệu", refresh: "LÀM MỚI", select_all: "Chọn tất cả", unselect_all: "Bỏ chọn tất cả", sourceFilter: "NGUỒN DỮ LIỆU",
        newSession: "ĐOẠN CHAT MỚI", history: "LỊCH SỬ TRÒ CHUYỆN", type_msg: "Nhập tin nhắn...", export_chat: "Xuất đoạn chat", listening: "Đang nghe...", placeholder: "Nhập câu hỏi hoặc yêu cầu...",
        chatSelect: "Chọn tất cả", chatUnselect: "Bỏ chọn tất cả", histo: "LỊCH SỬ TRÒ CHUYỆN",
        greeting: "CHÀO MỪNG ĐẾN VỚI KHÔNG GIAN GARIA!", newChat: "Cuộc trò chuyện mới", pbht: "Phiên bản hệ thống 7.0",
        noted: "GARIA AI có thể mắc sai lầm. Hãy kiểm tra lại thông tin quan trọng.", saveTXT: "Xuất nội dung",
        welcome_desc: "Trợ lý ảo cá nhân thông minh & toàn năng.", think: "GARIA đang suy nghĩ...",
        canhbao: "Chế độ Sáng/Tối (Chỉ áp dụng cho chủ đề mặc định)", voices: "GIỌNG NÓI", language: "NGÔN NGỮ",
        dev_info: "NHÀ PHÁT TRIỂN", contact_info: "LIÊN HỆ", personal_info: "THÔNG TIN CÁ NHÂN", full_name: "HỌ VÀ TÊN", dob: "NGÀY SINH", avatar_url: "LIÊN KẾT ẢNH",
        system_core: "CÀI ĐẶT HỆ THỐNG", sound: "Hiệu ứng", music: "Nhạc nền", notifications: "Thông báo", theme: "Chủ đề", confirm_crop: "Cắt ảnh", opendata: "MỞ THƯ MỤC DATA",
        uploadfolder: "NHẬP THƯ MỤC", uploadfile: "NHẬP TỆP TIN", rebuildDB: "KHỞI TẠO LẠI KHO DỮ LIỆU",
        alltypes: "Tất cả", search: "Tìm kiếm tên file, đường dẫn...", loi: "Luôn bên bạn trên hành trình khai phá bản thân", pb: "PHIÊN BẢN 7.0",
        indexed: "tài liệu đã được lập chỉ mục", fileName: "TÊN TỆP TIN", type: "Định dạng", size: "Kích cỡ", path: "Đường dẫn", alltype: "TẤT CẢ", imgs: "ẢNH",
        Pending: "Chưa xử lý", Ready: "Sẵn sàng", Processing: "Đang xử lý", Missing: "Không tìm thấy",
        themes: {
            sol: "MẶT TRỜI", mercury: "SAO THỦY", venus: "SAO KIM", earth: "TRÁI ĐẤT",
            mars: "SAO HỎA", jupiter: "SAO MỘC", saturn: "SAO THỔ", uranus: "THIÊN VƯƠNG", neptune: "HẢI VƯƠNG"
        }
    },
    en: {
        home: "HOME", ingest: "DATA", oracle: "CHAT", settings: "SETTINGS", status: "STATUS", online: "CONNECTED", offline: "DISCONNECTED",
        data_path: "Data Path", refresh: "REFRESH", select_all: "Select All", unselect_all: "Deselect All", sourceFilter: "DATA SOURCES",
        newSession: "NEW CHAT", history: "HISTORY", type_msg: "Type a message...", export_chat: "Export Chat", listening: "Listening...", placeholder: "Type your question or request...",
        chatSelect: "Select All", chatUnselect: "Deselect all", histo: "CHAT HISTORY", saveTXT: "Save docs",
        greeting: "WELCOME TO, GARIA SPACE!", newChat: "New chat", think: "GARIA is thinking...",
        noted: "GARIA AI may make mistakes. Please double-check the important information.", pbht: "System Version 7.0",
        welcome_desc: "Intelligent & All-powerful Personal Virtual Assistant.",
        canhbao: "Light / Dark Mode (Theme Standard Only)", voices: "VOICE", language: "LANGUAGE",
        dev_info: "DEVELOPER INFO", contact_info: "CONTACT", personal_info: "PERSONAL INFO", full_name: "FULL NAME", dob: "DATE OF BIRTH", avatar_url: "AVATAR URL",
        system_core: "SYSTEM SETTINGS", sound: "SFX", music: "BGM", notifications: "Notify", theme: "Theme", confirm_crop: "Crop Image", opendata: "OPEN FOLDER DATA",
        uploadfolder: "UPLOAD FOLDER", uploadfile: "UPLOAD FILE", rebuildDB: "REBUILD DATABASE",
        alltypes: "All Types", search: "Search for file names, paths, etc.", loi: "Always by your side on your journey of self-discovery.", pb: "VERSION 7.0", importurl: "Import from web URL",
        indexed: "documents indexed",
        themes: {
            sol: "SOL", mercury: "MERCURY", venus: "VENUS", earth: "EARTH",
            mars: "MARS", jupiter: "JUPITER", saturn: "SATURN", uranus: "URANUS", neptune: "NEPTUNE"
        }
    }
};

export const DEV_INFO = {
    name: "Nguyễn Trung Kiên",
    class: { vi: "K67, Khoa Toán-Tin", en: "K67, FAMI" },
    school: { vi: "Đại học Bách Khoa Hà Nội", en: "HUST" },
    phone: "(+84) 934 213 799",
    cleanPhone: "0934213799",
    email: "kiennt.ethan@gmail.com",
    social: "@kiennt.ethan",
    links: {
        drive: "https://drive.google.com/drive/folders/1lyV51Je87W5Mb9jjbCt_aLvABmx1zMmN?usp=sharing",
        onedrive: "https://husteduvn-my.sharepoint.com/:f:/g/personal/kien_nt227180_sis_hust_edu_vn/IgA0QtZ7I821SaLzf7dfq5xcAfPa69CPjOBpSJe6UUb2NEs?e=B7wVXW",
        github: "https://github.com/kiennt-ethan/GARIA_System"
    }
};