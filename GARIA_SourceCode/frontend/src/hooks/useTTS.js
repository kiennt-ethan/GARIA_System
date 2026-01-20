import { useState, useEffect, useCallback, useRef } from 'react';

export const useTTS = (enabled) => {
    const [isSpeaking, setIsSpeaking] = useState(false);
    const synth = useRef(window.speechSynthesis);

    // Lưu trữ 2 giọng riêng biệt
    const voicesRef = useRef({ vi: null, en: null });

    // 1. Hàm tìm giọng tốt nhất (Ưu tiên Google > Microsoft)
    const findVoices = useCallback(() => {
        const allVoices = synth.current.getVoices();

        if (allVoices.length === 0) return;

        // --- Tìm giọng Việt ---
        let vn = allVoices.find(v => v.lang === 'vi-VN' && v.name.includes('Google')); // Google Tiếng Việt
        if (!vn) vn = allVoices.find(v => v.lang === 'vi-VN' && v.name.includes('Microsoft')); // Microsoft An/HoaiMy
        if (!vn) vn = allVoices.find(v => v.lang === 'vi-VN'); // Bất kỳ giọng Việt nào

        // --- Tìm giọng Anh ---
        let en = allVoices.find(v => (v.lang === 'en-US' || v.lang === 'en-GB') && v.name.includes('Google'));
        if (!en) en = allVoices.find(v => v.lang.startsWith('en') && v.name.includes('Microsoft'));
        if (!en) en = allVoices.find(v => v.lang.startsWith('en'));

        voicesRef.current = { vi: vn, en: en };

        // Debug: Xem trình duyệt tìm được giọng nào
        // console.log("🗣️ Voices Loaded:", { 
        //     VI: vn ? vn.name : "Chưa cài giọng Việt", 
        //     EN: en ? en.name : "Chưa cài giọng Anh" 
        // });
    }, []);

    // 2. Tải danh sách giọng (Retry nếu Chrome load chậm)
    useEffect(() => {
        findVoices();
        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = findVoices;
        }

        // Thử lại sau 1s để chắc chắn load được
        const t = setTimeout(findVoices, 1000);
        return () => clearTimeout(t);
    }, [findVoices]);

    // 3. Hàm phát hiện ngôn ngữ đơn giản
    const detectLanguage = (text) => {
        // Kiểm tra ký tự có dấu đặc trưng của tiếng Việt
        const vietnamesePattern = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
        return vietnamesePattern.test(text) ? 'vi' : 'en';
    };

    // 4. Làm sạch văn bản
    const cleanText = (text) => {
        if (!text) return "";
        return text
            .replace(/```[\s\S]*?```/g, " Đã viết mã lệnh. ")
            .replace(/`([^`]+)`/g, "$1")
            .replace(/[*#_\[\]]/g, "")
            .replace(/https?:\/\/\S+/g, " đường dẫn ")
            .replace(/\n/g, ". ");
    };

    // 5. Hàm dừng (Khai báo trước)
    const cancel = useCallback(() => {
        if (synth.current.speaking || synth.current.pending) {
            synth.current.cancel();
            setIsSpeaking(false);
        }
    }, []);

    // 6. Hàm nói
    const speak = useCallback((text) => {
        if (!enabled || !text) return;

        cancel(); // Dừng câu cũ

        const cleanContent = cleanText(text);
        if (cleanContent.trim().length < 2) return;

        const utterance = new SpeechSynthesisUtterance(cleanContent);

        // Tự động chọn giọng dựa trên văn bản
        const langCode = detectLanguage(cleanContent);

        if (langCode === 'vi' && voicesRef.current.vi) {
            utterance.voice = voicesRef.current.vi;
            utterance.lang = 'vi-VN';
        } else if (langCode === 'en' && voicesRef.current.en) {
            utterance.voice = voicesRef.current.en;
            utterance.lang = 'en-US';
        } else {
            // Fallback: Nếu là tiếng Việt mà không có giọng Việt thì dùng tạm giọng Anh (hoặc ngược lại)
            // Nhưng ưu tiên giọng Việt nếu có bất kỳ giọng nào
            if (voicesRef.current.vi) utterance.voice = voicesRef.current.vi;
        }

        utterance.rate = 1.1;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = (e) => {
            console.error("TTS Error:", e);
            setIsSpeaking(false);
        };

        synth.current.speak(utterance);
    }, [enabled, cancel]);

    return { speak, cancel, isSpeaking };
};