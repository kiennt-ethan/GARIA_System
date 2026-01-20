import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { AnimatePresence, motion } from 'framer-motion';

import { API_URL, THEMES, TRANSLATIONS, DEFAULT_USER } from './constants';
import { useAudioEngine } from './hooks/useAudio';
import { useTTS } from './hooks/useTTS';

// 👇 Đã bỏ WarpTransition khỏi import theo yêu cầu cũ
import { StarField, SpiderWeb, ZodiacReveal, BootScreen, Toast, GlobalStyles } from './components/Visuals';
import HUD from './components/HUD';
import HomeView from './components/HomeView';
import DataView from './components/DataView';
import ChatView from './components/chat/ChatView';
import SettingsView from './components/SettingsView';

const App = () => {
    // --- STATE KHỞI TẠO (ĐÃ NÂNG CẤP LOCAL STORAGE) ---
    const [booted, setBooted] = useState(false);
    const [activeTab, setActiveTab] = useState('home');

    // 1. Load Theme
    const [theme, setTheme] = useState(() => {
        try {
            const saved = localStorage.getItem('garia_theme_id');
            return saved && THEMES[saved] ? THEMES[saved] : THEMES.sol;
        } catch { return THEMES.sol; }
    });

    // 2. Load chế độ Sáng/Tối
    const [isLightMode, setIsLightMode] = useState(() => {
        try {
            const saved = localStorage.getItem('garia_light_mode');
            return saved === 'true';
        } catch { return false; }
    });

    // Ngôn ngữ
    const [lang, setLang] = useState('vi');
    const t = TRANSLATIONS[lang];

    // 3. Load User Profile (An toàn tuyệt đối)
    const [user, setUser] = useState(() => {
        try {
            const saved = localStorage.getItem('garia_user');
            return saved ? JSON.parse(saved) : DEFAULT_USER;
        } catch (e) {
            return DEFAULT_USER;
        }
    });

    // --- EFFECTS: TỰ ĐỘNG LƯU ---
    useEffect(() => { localStorage.setItem('garia_user', JSON.stringify(user)); }, [user]);
    useEffect(() => { localStorage.setItem('garia_theme_id', theme.id); }, [theme]);
    useEffect(() => { localStorage.setItem('garia_light_mode', isLightMode); }, [isLightMode]);

    // --- STATE DỮ LIỆU ---
    // Mặc định là mảng rỗng [] để tránh lỗi .map() khi chưa có dữ liệu
    const [files, setFiles] = useState([]);
    const [sessions, setSessions] = useState([{ id: 'init', title: 'New Chat', messages: [], is_pinned: false }]);
    const [currentSessionId, setCurrentSessionId] = useState('init');
    const [input, setInput] = useState('');

    // --- STATE UI & SETTINGS ---
    const [loading, setLoading] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [bgmEnabled, setBgmEnabled] = useState(false);
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const [ttsEnabled, setTtsEnabled] = useState(false);

    const [isConnected, setIsConnected] = useState(false);
    const [zodiacRevealing, setZodiacRevealing] = useState(false);
    const [toast, setToast] = useState(null);

    // --- REFS & HOOKS ---
    const abortControllerRef = useRef(null);
    const { playSFX, toggleBGM, initCtx } = useAudioEngine(soundEnabled, bgmEnabled);
    const { speak, cancel: cancelSpeech, isSpeaking } = useTTS(ttsEnabled);

    const isLight = theme.id === 'sol' && isLightMode;

    const handleGlobalClick = () => { initCtx(); };

    useEffect(() => toggleBGM(bgmEnabled), [bgmEnabled]);

    // Auto hide toast
    useEffect(() => {
        if (toast) {
            const t = setTimeout(() => setToast(null), 3000);
            return () => clearTimeout(t);
        }
    }, [toast]);

    // Tải tin nhắn khi chuyển tab hoặc session
    useEffect(() => {
        if (isConnected && currentSessionId && currentSessionId !== 'init' && activeTab === 'chat') {
            const session = sessions.find(s => s.id === currentSessionId);
            // Nếu session tồn tại nhưng chưa có messages (hoặc mảng rỗng), thử load lại
            if (session && (!session.messages || session.messages.length === 0)) {
                handleSelectSession(currentSessionId);
            }
        }
    }, [currentSessionId, activeTab, isConnected]);

    // --- API CALLS (ĐÃ SỬA LỖI CRASH) ---

    const fetchFiles = async () => {
        try {
            const res = await axios.get(`${API_URL}/files`);
            // 👇 FIX: Kiểm tra kỹ cấu trúc trả về. Nếu undefined thì gán mảng rỗng
            const fileList = res.data?.files || res.data || [];
            setFiles(Array.isArray(fileList) ? fileList : []);
        } catch (e) {
            console.error("Lỗi tải files:", e);
            setFiles([]); // Fallback về rỗng
        }
    };

    const loadSessions = async () => {
        try {
            const res = await axios.get(`${API_URL}/chat/sessions`);
            // 👇 FIX: Xử lý dữ liệu mềm dẻo hơn
            const rawData = res.data?.data || res.data; // Phòng trường hợp backend trả về { data: [...] } hoặc [...]

            if (Array.isArray(rawData)) {
                const safeSessions = rawData.map(s => ({
                    ...s,
                    messages: Array.isArray(s.messages) ? s.messages : [] // Đảm bảo messages luôn là mảng
                }));

                setSessions(safeSessions);

                // Nếu đang ở session ảo 'init' mà có danh sách thật, nhảy vào cái đầu tiên
                if (safeSessions.length > 0 && (!currentSessionId || currentSessionId === 'init' || !safeSessions.find(s => s.id === currentSessionId))) {
                    setCurrentSessionId(safeSessions[0].id);
                }
            } else {
                setSessions([]); // Không có session nào
            }
        } catch (e) {
            console.error("Err loading sessions", e);
            setSessions([]);
        }
    };

    // Khởi động App
    useEffect(() => {
        const initApp = async () => {
            try {
                // Check server alive
                await axios.get(`${API_URL}`);
                setIsConnected(true);
                // Load dữ liệu song song
                await Promise.all([fetchFiles(), loadSessions()]);
            } catch (e) {
                console.warn("Backend offline or booting...", e);
                setIsConnected(false);
            }
        };
        initApp();

        // Polling status
        const statusInterval = setInterval(async () => {
            try {
                const res = await axios.get(`${API_URL}/system/status`);
                if (res.data.needs_rebuild) setToast("Dữ liệu mới! Vào tab Data để cập nhật.");
            } catch (e) { }
        }, 30000);
        return () => clearInterval(statusInterval);
    }, []);

    // --- TTS LOGIC ---
    useEffect(() => {
        if (!isGenerating && sessions.length > 0 && activeTab === 'chat') {
            const currentSession = sessions.find(s => s.id === currentSessionId);
            if (currentSession && Array.isArray(currentSession.messages) && currentSession.messages.length > 0) {
                const lastMsg = currentSession.messages[currentSession.messages.length - 1];
                if (lastMsg && (lastMsg.role === 'ai' || lastMsg.role === 'assistant')) {
                    speak(lastMsg.content);
                }
            }
        }
    }, [isGenerating]);

    useEffect(() => {
        if (activeTab !== 'chat') cancelSpeech();
    }, [activeTab]);

    // --- CHAT HANDLERS ---
    const handleNewSession = async () => {
        cancelSpeech();
        try {
            const res = await axios.post(`${API_URL}/chat/sessions`, { title: "New Chat" });
            const newSession = { id: res.data.id, title: res.data.title || "Chat mới", messages: [], is_pinned: false };
            setSessions(prev => [newSession, ...prev]);
            setCurrentSessionId(newSession.id);
            playSFX('click');
        } catch (e) { setToast("Lỗi tạo session"); }
    };

    const handleRenameSession = async (id, title) => {
        try {
            await axios.patch(`${API_URL}/chat/sessions/${id}`, { title });
            setSessions(prev => prev.map(s => s.id === id ? { ...s, title } : s));
            playSFX('click');
        } catch (e) { setToast("Lỗi đổi tên"); }
    };

    const handleDeleteSession = async (id) => {
        try {
            await axios.delete(`${API_URL}/chat/sessions/${id}`);
            const remaining = sessions.filter(s => s.id !== id);
            setSessions(remaining);
            if (id === currentSessionId) {
                cancelSpeech();
                if (remaining.length > 0) setCurrentSessionId(remaining[0].id);
                else handleNewSession();
            }
            playSFX('click');
        } catch (e) { setToast("Lỗi xóa session"); }
    };

    const handleDeleteMessage = async (msgId) => {
        if (!window.confirm("Bạn chắc chắn muốn xóa tin nhắn này?")) return;
        setSessions(prev => prev.map(s => {
            if (s.id === currentSessionId) {
                const newMsgs = (s.messages || []).filter(m => m.id !== msgId);
                return { ...s, messages: newMsgs };
            }
            return s;
        }));
        playSFX('delete');
        try {
            await axios.delete(`${API_URL}/chat/messages/${msgId}`);
        } catch (e) {
            console.error("Lỗi xóa tin nhắn:", e);
            setToast("Không thể xóa tin nhắn trong DB");
            handleSelectSession(currentSessionId);
        }
    };

    const handlePinSession = async (id) => {
        try {
            await axios.patch(`${API_URL}/chat/sessions/${id}/pin`);
            setSessions(prev => {
                const updatedList = prev.map(s => s.id === id ? { ...s, is_pinned: !s.is_pinned } : s);
                return updatedList.sort((a, b) => {
                    const pinA = Boolean(a.is_pinned);
                    const pinB = Boolean(b.is_pinned);
                    if (pinA === pinB) return 0;
                    return pinA ? -1 : 1;
                });
            });
            playSFX('click');
        } catch (e) { console.error(e); setToast("Lỗi ghim session"); }
    };

    const handleSelectSession = async (id) => {
        cancelSpeech();
        setCurrentSessionId(id);
        try {
            const res = await axios.get(`${API_URL}/chat/sessions/${id}/messages`);
            // 👇 FIX: Đảm bảo messages luôn là mảng
            const msgs = Array.isArray(res.data) ? res.data : [];
            setSessions(prev => prev.map(s => s.id === id ? { ...s, messages: msgs } : s));
        } catch (e) { console.error(e); }
    };

    // --- HÀM GỬI TIN NHẮN ---
    const handleSend = async (isHybrid, selectedFiles) => {
        if (!input.trim()) return;
        cancelSpeech();

        const question = input;
        const userMsg = { role: 'user', content: question };

        setInput("");

        setSessions(prev => prev.map(s => {
            if (s.id === currentSessionId) {
                const currentMsgs = Array.isArray(s.messages) ? s.messages : [];
                return { ...s, messages: [...currentMsgs, userMsg] };
            }
            return s;
        }));

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/query`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    session_id: currentSessionId,
                    question: question,
                    use_general_knowledge: isHybrid,
                    selected_files: selectedFiles,
                    user_info: user
                })
            });

            if (!response.ok) throw new Error("Network response was not ok");

            setLoading(false);
            setIsGenerating(true);

            setSessions(prev => prev.map(s =>
                s.id === currentSessionId
                    ? { ...s, messages: [...(s.messages || []), { role: 'ai', content: "", sources: [] }] }
                    : s
            ));

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop();

                for (const line of lines) {
                    if (!line.trim()) continue;
                    try {
                        const data = JSON.parse(line);

                        setSessions(prev => prev.map(s => {
                            if (s.id === currentSessionId) {
                                const newMsgs = [...(s.messages || [])];
                                const lastMsgIndex = newMsgs.length - 1;
                                if (lastMsgIndex >= 0) {
                                    const lastMsg = { ...newMsgs[lastMsgIndex] };
                                    if (data.type === 'content') lastMsg.content += data.token;
                                    else if (data.type === 'sources') lastMsg.sources = data.sources;
                                    else if (data.type === 'meta') lastMsg.mode = data.mode;
                                    else if (data.type === 'error') {
                                        lastMsg.content += `\n[Lỗi: ${data.token}]`;
                                        playSFX('error');
                                    }
                                    newMsgs[lastMsgIndex] = lastMsg;
                                    return { ...s, messages: newMsgs };
                                }
                            }
                            return s;
                        }));
                    } catch (e) { console.error("Stream parse err", e); }
                }
            }

            if (currentSessionId) {
                await handleSelectSession(currentSessionId);
            }

        } catch (err) {
            console.error(err);
            playSFX('error');
            setSessions(prev => prev.map(s => {
                if (s.id === currentSessionId) {
                    const msgs = s.messages || [];
                    return { ...s, messages: [...msgs, { role: 'ai', content: "⚠️ Mất kết nối server." }] };
                }
                return s;
            }));
        } finally {
            setIsGenerating(false);
            setLoading(false);
        }
    };

    const handleUpload = async (data) => {
        if (data.type === 'file') {
            setToast("Đang tải lên...");
            for (const file of data.files) {
                const fd = new FormData(); fd.append('file', file);
                try { await axios.post(`${API_URL}/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }); }
                catch (e) { setToast("Lỗi tải file: " + file.name); playSFX('error'); }
            }
        }
        fetchFiles();
        playSFX('scan');
    };

    const handleRebuild = async () => {
        if (!confirm("Rebuild Database?")) return;
        setToast("Đang xử lý...");
        try { await axios.post(`${API_URL}/rebuild`); setToast("Xong!"); setTimeout(fetchFiles, 2000); }
        catch (e) { setToast("Lỗi Rebuild"); playSFX('error'); }
    };

    const handleStop = () => {
        if (abortControllerRef.current) abortControllerRef.current.abort();
        setIsGenerating(false);
        setLoading(false);
        cancelSpeech();
    };

    if (!booted) return <BootScreen onComplete={() => setBooted(true)} />;

    return (
        <div onClick={handleGlobalClick} className={`relative w-screen h-screen overflow-hidden transition-colors duration-700 ${isLight ? 'theme-light' : ''}`} style={{ fontSize: '16px' }}>
            <GlobalStyles />

            <StarField theme={theme} isLight={isLight} zodiacFocus={false} user={user} mouseEffect={theme.mouseEffect} />
            <SpiderWeb theme={theme} isLight={isLight} />

            <AnimatePresence>
                {zodiacRevealing && <ZodiacReveal user={user} theme={theme} onComplete={() => setZodiacRevealing(false)} />}
                {toast && notificationsEnabled && <Toast message={toast} onClose={() => setToast(null)} />}
            </AnimatePresence>

            <HUD activeTab={activeTab} setActiveTab={setActiveTab} user={user} theme={theme} lang={lang} playSFX={playSFX} isConnected={isConnected} isLight={isLight} />

            <div className="absolute inset-0 top-16 w-full h-[calc(100vh-4rem)]">
                <AnimatePresence mode="wait">
                    <motion.div key={activeTab} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.05 }} transition={{ duration: 0.3 }} className="w-full h-full">

                        {activeTab === 'home' && (
                            <HomeView
                                theme={theme} lang={lang} isLight={isLight} user={user} playSFX={playSFX}
                                toggleTheme={() => {
                                    setIsLightMode(!isLightMode);
                                    setTheme(THEMES.sol);
                                }}
                            />
                        )}

                        {activeTab === 'data' && (
                            <DataView files={files || []} onUpload={handleUpload} onRebuild={handleRebuild} onRefresh={fetchFiles} theme={theme} lang={lang} playSFX={playSFX} isLight={isLight} t={TRANSLATIONS[lang]} setToast={setToast} />
                        )}

                        {activeTab === 'chat' && (
                            <ChatView
                                sessions={sessions || []}
                                currentId={currentSessionId}
                                onNewSession={handleNewSession}
                                onSelectSession={handleSelectSession}
                                onRenameSession={handleRenameSession}
                                onDeleteSession={handleDeleteSession}
                                onDeleteMessage={handleDeleteMessage}
                                onPinSession={handlePinSession}
                                messages={sessions.find(s => s.id === currentSessionId)?.messages || []}
                                input={input}
                                setInput={setInput}
                                onSend={handleSend}
                                onStop={handleStop}
                                loading={loading}
                                isGenerating={isGenerating}
                                files={files || []}
                                theme={theme}
                                lang={lang}
                                playSFX={playSFX}
                                isLight={isLight}
                                t={TRANSLATIONS[lang]}
                                setToast={setToast}
                                agentStatus={loading ? "Đang suy nghĩ..." : "Sẵn sàng"}
                                onSpeak={speak}
                                onStopSpeak={cancelSpeech}
                                isSpeaking={isSpeaking}
                            />
                        )}

                        {activeTab === 'settings' && <SettingsView
                            user={user} setUser={setUser}
                            theme={theme}
                            setTheme={setTheme}
                            lang={lang} setLang={setLang}
                            soundEnabled={soundEnabled} setSoundEnabled={setSoundEnabled}
                            bgmEnabled={bgmEnabled} setBgmEnabled={setBgmEnabled}
                            notificationsEnabled={notificationsEnabled} setNotificationsEnabled={setNotificationsEnabled}
                            isLight={isLight} isLightMode={isLightMode}
                            setIsLightMode={setIsLightMode}
                            t={TRANSLATIONS[lang]} playSFX={playSFX}
                            onZodiacUpdate={() => { setZodiacRevealing(true); playSFX('zodiac'); }}
                            setToast={setToast}
                            ttsEnabled={ttsEnabled} setTtsEnabled={setTtsEnabled}
                        />}

                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
};

export default App;