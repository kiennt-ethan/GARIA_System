import React, { useRef, useState, useEffect } from 'react';
import { Send, StopCircle, Mic, Paperclip, ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import { API_URL } from '../../constants';

// Helper tạo màu shadow
const hexToRgba = (hex, alpha) => {
    if (!hex) return `rgba(0,0,0,${alpha})`;
    let r = 0, g = 0, b = 0;
    if (hex.length === 4) {
        r = parseInt(hex[1] + hex[1], 16);
        g = parseInt(hex[2] + hex[2], 16);
        b = parseInt(hex[3] + hex[3], 16);
    } else if (hex.length === 7) {
        r = parseInt(hex.substring(1, 3), 16);
        g = parseInt(hex.substring(3, 5), 16);
        b = parseInt(hex.substring(5, 7), 16);
    }
    return `rgba(${r},${g},${b},${alpha})`;
};

const ChatInput = ({ input, setInput, onSend, onStop, isGenerating, loading, isLight, theme, t, playSFX }) => {
    const textareaRef = useRef(null);
    const fileInputRef = useRef(null);

    // --- 1. LOGIC VOICE (TỪ BẢN GỐC CỦA BẠN) ---
    const [isRecording, setIsRecording] = useState(false);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);

    const handleMicClick = async () => {
        if (isRecording) stopRecording();
        else startRecording();
    };

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            audioChunksRef.current = [];

            mediaRecorderRef.current.ondataavailable = (event) => {
                if (event.data.size > 0) audioChunksRef.current.push(event.data);
            };

            mediaRecorderRef.current.onstop = async () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                await sendAudioToBackend(audioBlob);
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorderRef.current.start();
            setIsRecording(true);
            playSFX('click');
        } catch (error) {
            console.error("Lỗi Micro:", error);
            alert("Không thể truy cập Micro! Vui lòng kiểm tra quyền.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            playSFX('click');
        }
    };

    const sendAudioToBackend = async (audioBlob) => {
        const formData = new FormData();
        formData.append("file", audioBlob, "recording.webm");
        try {
            const res = await axios.post(`${API_URL}/voice/transcribe`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            if (res.data.status === 'success') {
                const text = res.data.text;
                setInput(prev => (prev ? prev + " " + text : text));
            }
        } catch (error) {
            console.error("Lỗi Transcribe:", error);
        }
    };

    // --- 2. LOGIC FILE ---
    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            playSFX('click');
            alert(`Đã chọn: ${file.name}`);
            e.target.value = null;
        }
    };
    const triggerFileUpload = () => { playSFX('click'); fileInputRef.current?.click(); };

    // --- 3. AUTO RESIZE ---
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            const newHeight = Math.min(textareaRef.current.scrollHeight, 200);
            textareaRef.current.style.height = `${newHeight}px`;
        }
    }, [input]);

    // --- 4. HÀM GỬI TIN (QUAN TRỌNG: ĐÃ FIX ĐƠN GIẢN HÓA) ---
    const handleSendClick = () => {
        if (!input || !input.trim()) return; // Chỉ chặn nếu rỗng

        onSend(); // Gọi hàm gửi của cha
        playSFX('send');

        // Reset chiều cao textarea
        if (textareaRef.current) textareaRef.current.style.height = '48px';
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault(); // Chặn xuống dòng
            handleSendClick();  // Gọi hàm gửi
        }
    };

    // Biến kiểm tra để disable nút (Visual only)
    const hasInput = input && input.trim().length > 0;

    return (
        <div className="relative w-full max-w-4xl mx-auto">
            <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} />

            <div
                className={`
                    w-full rounded-2xl border flex items-end gap-2 p-2 transition-all duration-300
                    ${isLight
                        ? 'bg-white/90 border-slate-300 shadow-[0_8px_30px_rgba(0,0,0,0.12)]'
                        : 'bg-black/40 border-white/10 shadow-2xl backdrop-blur-xl'
                    }
                    ${isRecording ? 'border-red-500/50 shadow-[0_0_20px_rgba(239,68,68,0.2)]' : ''}
                `}
                style={{ borderColor: isRecording ? '#ef4444' : (isLight ? undefined : 'rgba(255,255,255,0.1)') }}
            >
                {/* Viền phát sáng ảo */}
                <div className="absolute inset-0 rounded-2xl pointer-events-none transition-opacity duration-300 opacity-0 focus-within:opacity-100"
                    style={{ boxShadow: `0 0 0 2px ${isRecording ? '#ef4444' : hexToRgba(theme.color, 0.3)}`, zIndex: -1 }}>
                </div>

                {/* Nút bên trái */}
                <div className="flex pb-1 pl-1 gap-1">
                    <button
                        onClick={triggerFileUpload}
                        className={`p-2 rounded-full transition-all hover:scale-110 active:scale-95 ${isLight ? 'hover:bg-slate-100 text-slate-400 hover:text-slate-600' : 'hover:bg-white/10 text-white/40 hover:text-white'}`}
                    >
                        <Paperclip size={20} />
                    </button>
                </div>

                {/* Textarea */}
                <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={isRecording ? t.listening : (t.placeholder || "Nhập câu hỏi...")}
                    rows={1}
                    // Bỏ disabled={isGenerating} để tránh bị kẹt nếu hệ thống lỗi
                    className={`
                        flex-1 bg-transparent border-none outline-none resize-none 
                        py-3 px-2 text-[15px] leading-relaxed custom-scrollbar font-medium
                        placeholder:transition-opacity
                        ${isLight ? 'text-slate-800 placeholder:text-slate-400' : 'text-white placeholder:text-white/30'}
                    `}
                    style={{ minHeight: '48px', maxHeight: '200px' }}
                />

                {/* Nút bên phải */}
                <div className="flex gap-2 pb-1 pr-1 items-center z-10">
                    <button
                        onClick={handleMicClick}
                        className={`
                            p-2 rounded-full transition-all hover:scale-110 active:scale-95 relative
                            ${isLight ? 'text-slate-400 hover:text-slate-600' : 'text-white/40 hover:text-white'}
                            ${isRecording ? 'text-red-500 bg-red-500/10' : (isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10')}
                        `}
                    >
                        <Mic size={20} className={isRecording ? "animate-pulse" : ""} />
                        {isRecording && <span className="absolute inset-0 rounded-full animate-ping bg-red-500/20"></span>}
                    </button>

                    {/* NÚT SEND/STOP */}
                    <AnimatePresence mode="wait">
                        {isGenerating ? (
                            <motion.button
                                key="stop"
                                type="button"
                                initial={{ scale: 0, rotate: 180 }}
                                animate={{ scale: 1, rotate: 0 }}
                                exit={{ scale: 0, rotate: -180 }}
                                onClick={(e) => { e.preventDefault(); onStop(); playSFX('click'); }}
                                // 👇 CẬP NHẬT CLASSNAME Ở ĐÂY:
                                className="w-10 h-10 rounded-xl flex items-center justify-center backdrop-blur-md border border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.4)] hover:shadow-[0_0_25px_rgba(239,68,68,0.6)] transition-all active:scale-90"
                                style={{
                                    // 👇 THÊM GRADIENT ĐỎ TRONG SUỐT:
                                    background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.4) 0%, rgba(239, 68, 68, 0.1) 100%)'
                                }}
                                title="Dừng lại"
                            >
                                {/* Thêm drop-shadow cho icon để nổi bật trên nền kính */}
                                <StopCircle size={20} className="text-white drop-shadow-[0_0_2px_rgba(0,0,0,0.5)]" fill="currentColor" />
                            </motion.button>
                        ) : (
                            <motion.button
                                key="send"
                                initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 90 }}
                                onClick={handleSendClick} // Gọi hàm gửi trực tiếp
                                disabled={!hasInput}      // Chỉ disable khi không có chữ
                                className={`
                                    w-10 h-10 rounded-xl flex items-center justify-center transition-all border
                                    ${hasInput
                                        ? 'cursor-pointer hover:scale-105 active:scale-90 hover:shadow-xl'
                                        : 'opacity-40 cursor-not-allowed grayscale border-transparent bg-white/5'
                                    }
                                `}
                                style={{
                                    background: hasInput ? `linear-gradient(135deg, ${hexToRgba(theme.color, 0.6)} 0%, ${hexToRgba(theme.color, 0.2)} 100%)` : undefined,
                                    borderColor: hasInput ? hexToRgba(theme.color, 0.5) : 'transparent',
                                    color: isLight && !hasInput ? '#94a3b8' : '#fff',
                                    boxShadow: hasInput ? `0 4px 15px -3px ${hexToRgba(theme.color, 0.4)}, inset 0 1px 1px rgba(255,255,255,0.2)` : 'none'
                                }}
                            >
                                <Send size={18} fill={hasInput ? "currentColor" : "none"} className={`ml-0.5 pointer-events-none ${hasInput ? '' : 'opacity-80'}`} />
                            </motion.button>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            <div className={`text-center mt-3 text-[10px] font-medium tracking-wide select-none transition-colors ${isLight ? 'text-slate-400' : 'text-white/30'}`}>
                {t.noted}
            </div>
        </div>
    );
};

export default ChatInput;