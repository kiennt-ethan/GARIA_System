import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    X, MessageSquare, Plus, Edit2, Trash2, ChevronLeft, ChevronRight,
    Download, CheckSquare, Square, Sparkles, Cpu, FileText,
    Pin, PinOff, ExternalLink, Copy, ShieldCheck, Activity, Globe, Zap, Search, Bookmark, Volume2, StopCircle
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import axios from 'axios';
import 'katex/dist/katex.min.css';

import ChatInput from './ChatInput';
import { API_URL } from '../../constants';

// --- HELPER ---
const hexToRgba = (hex, alpha) => {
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

// --- [FIXED] THINKING INDICATOR ---
// Đã thêm logic xử lý an toàn cho prop 'mode'
const ThinkingIndicator = ({ theme, isLight, mode }) => {
    // 1. Cấu hình nội dung hiển thị cho từng chế độ
    const config = {
        strict: { text: "Đang tra cứu dữ liệu chính xác...", icon: ShieldCheck },
        hybrid: { text: "Đang phân tích và suy luận tổng hợp...", icon: Zap },
        default: { text: "GARIA đang xử lý...", icon: Cpu }
    };

    // 2. Logic an toàn: Nếu mode không hợp lệ, dùng default
    // Điều này ngăn chặn lỗi "reading 'think' of undefined"
    const currentConfig = (mode && config[mode]) ? config[mode] : config['default'];
    const Icon = currentConfig.icon;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
            className="flex gap-4 mb-6"
        >
            <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center overflow-hidden border shadow-md mt-0.5 ${isLight ? 'bg-white border-slate-300' : 'bg-black/40 border-white/10'}`}>
                <Icon size={20} className="animate-pulse" style={{ color: theme.color }} />
            </div>
            <div className={`
            relative px-5 py-4 rounded-2xl rounded-tl-none border shadow-md flex items-center gap-3 backdrop-blur-md
            ${isLight ? 'bg-white/95 border-slate-300' : 'bg-black/40 border-white/10'}
        `}>
                <div className="flex gap-1 h-3 items-center">
                    {[0, 1, 2].map((i) => (
                        <motion.div
                            key={i}
                            className="w-1.5 rounded-full bg-current"
                            style={{ color: theme.color, height: '100%' }}
                            animate={{ scaleY: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }}
                            transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }}
                        />
                    ))}
                </div>
                <span className={`text-xs font-medium tracking-wide ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
                    {currentConfig.text}
                </span>
            </div>
        </motion.div>
    );
};

// --- MESSAGE BUBBLE ---
const MessageBubble = ({ msg, index, isLast, theme, isLight, onCopy, onEdit, onDelete, onOpenFile, onSpeak, isSpeakingThis }) => {
    const isUser = msg.role === 'user';

    // --- LOGIC GIẢI MÃ MODE TỪ SOURCES ---
    let mode = msg.mode || 'strict';
    let displaySources = [];

    if (msg.sources && Array.isArray(msg.sources)) {
        const metaSource = msg.sources.find(s => s.type === 'meta_mode');
        if (metaSource) {
            mode = metaSource.value;
        }
        displaySources = msg.sources.filter(s => s.type !== 'meta_mode');
    }

    const MarkdownComponents = {
        p: ({ children }) => <p className={`mb-2 leading-relaxed last:mb-0 text-[15px] break-words ${isLight && !isUser ? 'text-slate-800' : 'text-inherit'}`}>{children}</p>,
        a: ({ href, children }) => {
            const isFileLink = !href.startsWith('http');
            return (
                <a href={href} onClick={(e) => { if (isFileLink) { e.preventDefault(); onOpenFile(href); } }} target="_blank" rel="noopener noreferrer" style={{ color: isUser ? 'white' : theme.color }} className="font-bold cursor-pointer hover:underline decoration-dotted underline-offset-4 bg-black/10 px-1 rounded mx-0.5">{children}</a>
            );
        },
        code: ({ node, inline, className, children, ...props }) => inline ? <code className={`px-1.5 py-0.5 rounded font-mono text-sm border font-medium ${isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-white/10 border-white/10 text-yellow-200'}`} {...props}>{children}</code> : <code className={`block p-4 rounded-lg font-mono text-sm whitespace-pre-wrap my-3 border overflow-x-auto custom-scrollbar shadow-inner ${isLight ? 'bg-slate-50 border-slate-300 text-slate-800' : 'bg-black/30 border-white/10 text-gray-200'}`} {...props}>{children}</code>,
        table: ({ children }) => <div className={`overflow-x-auto my-4 rounded-lg border shadow-sm ${isLight ? 'border-slate-300' : 'border-white/10'}`}><table className="w-full text-left text-sm border-collapse min-w-full">{children}</table></div>,
        th: ({ children }) => <th className={`p-2 border-b font-bold ${isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-white/10 border-white/10 text-white/90'}`}>{children}</th>,
        td: ({ children }) => <td className={`p-2 border-b ${isLight ? 'border-slate-200 text-slate-700' : 'border-white/5 text-gray-300'}`}>{children}</td>,
    };

    const getPageInfo = (s) => {
        let p = s.page_label ?? s.page ?? s.page_number;
        if (s.metadata) {
            const metaPage = s.metadata.page ?? s.metadata.page_number ?? s.metadata.Page ?? s.metadata['loc.pageNumber'];
            if (metaPage !== undefined && metaPage !== null) p = metaPage;
        }
        if (p === undefined || p === null || String(p).trim() === "") return "Trích đoạn";
        const pStr = String(p).toLowerCase();
        if (pStr.includes('trang') || pStr.includes('page')) return p;
        return `Trang ${p}`;
    };

    return (
        <div className={`group flex gap-4 relative ${isUser ? 'flex-row-reverse' : ''} mb-6 w-full`}>
            {!isUser && (
                <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center overflow-hidden border shadow-md mt-0.5 ${isLight ? 'bg-white border-slate-300' : 'bg-black/40 border-white/10'}`}>
                    <Cpu size={20} style={{ color: theme.color }} />
                </div>
            )}

            <div className={`relative max-w-[95%] md:max-w-[90%] xl:max-w-[85%] ${isUser ? 'flex items-end flex-col' : ''}`}>
                <div className={`flex items-center gap-1 p-1 rounded-lg backdrop-blur-xl border shadow-lg opacity-0 group-hover:opacity-100 transition-all duration-200 absolute ${isUser ? 'right-0 -top-9' : 'left-0 -top-9'} z-20 scale-95 ${isLight ? 'bg-white/90 border-slate-200' : 'bg-black/80 border-white/20'}`}>
                    <button onClick={() => onSpeak(msg.content)} className={`p-1.5 rounded transition relative ${isSpeakingThis ? 'text-red-500 bg-red-100/10' : (isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-white/20 text-gray-300')}`} title={isSpeakingThis ? "Dừng đọc" : "Đọc nội dung"}>
                        {isSpeakingThis ? <><span className="absolute inset-0 rounded-full animate-ping opacity-20 bg-red-500"></span><StopCircle size={13} fill="currentColor" /></> : <Volume2 size={13} />}
                    </button>
                    <button onClick={() => onCopy(msg.content)} className={`p-1.5 rounded transition ${isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-white/20 text-gray-300'}`} title="Sao chép"><Copy size={13} /></button>
                    {isUser && <button onClick={() => onEdit(msg.content)} className={`p-1.5 rounded transition ${isLight ? 'hover:bg-slate-100 text-blue-600' : 'hover:bg-white/20 text-blue-400'}`} title="Sửa"><Edit2 size={13} /></button>}
                    <button onClick={(e) => { e.stopPropagation(); if (msg.id) onDelete(msg.id); else alert("Lỗi: Tin nhắn này chưa có ID"); }} className={`p-1.5 rounded transition ${isLight ? 'hover:bg-red-50 text-red-600' : 'hover:bg-red-500/20 text-red-400'}`} title={`Xóa (ID: ${msg.id || 'N/A'})`}><Trash2 size={13} /></button>
                </div>

                <div className={`relative px-5 py-4 text-sm leading-relaxed backdrop-blur-2xl border transition-all duration-300 ${isUser ? `rounded-2xl rounded-tr-sm text-white shadow-lg border-white/10` : `rounded-2xl rounded-tl-sm shadow-md ${isLight ? 'bg-white/95 border-slate-300 text-slate-800' : 'bg-black/40 border-white/10 text-gray-100 shadow-black/20'}`}`} style={{ background: isUser ? `linear-gradient(135deg, ${hexToRgba(theme.color, isLight ? 0.95 : 0.6)} 0%, ${hexToRgba(theme.color, isLight ? 0.8 : 0.3)} 100%)` : undefined, borderColor: isUser ? `${hexToRgba(theme.color, 0.5)}` : undefined }}>
                    {!isUser && (
                        <div className={`flex items-center gap-2 mb-3 pb-2 border-b w-full select-none ${isLight ? 'border-slate-200' : 'border-white/5'}`}>
                            {mode === 'hybrid' ? (
                                <>
                                    <div className={`flex items-center justify-center w-5 h-5 rounded-full ${isLight ? 'bg-cyan-100 text-cyan-600' : 'bg-cyan-500/20 text-cyan-400'}`}><Zap size={12} fill="currentColor" /></div>
                                    <span className={`text-[10px] font-bold uppercase tracking-widest ${isLight ? 'text-cyan-700' : 'text-cyan-400'}`}>Hybrid Answer</span>
                                </>
                            ) : (
                                <>
                                    <div className={`flex items-center justify-center w-5 h-5 rounded-full ${isLight ? 'bg-yellow-100 text-yellow-600' : 'bg-yellow-500/20 text-yellow-400'}`}><ShieldCheck size={12} /></div>
                                    <span className={`text-[10px] font-bold uppercase tracking-widest ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>Strict Mode</span>
                                </>
                            )}
                        </div>
                    )}

                    <div className="markdown-body w-full"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={MarkdownComponents}>{msg.content || (isLast ? "..." : "")}</ReactMarkdown></div>

                    {displaySources && displaySources.length > 0 && (
                        <div className={`mt-4 pt-3 border-t border-dashed animate-fade-in ${isLight ? 'border-slate-300' : 'border-white/10'}`}>
                            <span className={`text-[10px] flex items-center gap-1 w-full uppercase font-bold mb-2 tracking-wider ${isLight ? 'text-slate-500 opacity-90' : 'text-white/60 opacity-70'}`}>
                                <Sparkles size={11} style={{ color: theme.color }} /> Nguồn tham khảo ({displaySources.length}):
                            </span>
                            <div className="flex gap-2 overflow-x-auto pb-1 w-full snap-x" style={{ scrollbarWidth: 'none' }}>
                                {[...new Map(displaySources.map(item => [item.file_name + getPageInfo(item), item])).values()].map((s, idx) => (
                                    <button key={idx} onClick={() => onOpenFile(s.file_name)} className={`snap-start shrink-0 group flex flex-col items-start gap-1 p-2.5 rounded-lg border min-w-[140px] max-w-[180px] cursor-pointer transition-all hover:scale-[1.02] active:scale-95 ${isLight ? 'bg-slate-50 border-slate-300 hover:bg-white text-slate-700' : 'bg-white/5 border-white/10 hover:bg-white/10 text-white'}`} title={s.text_snippet || "Nhấn để mở file"}>
                                        <div className="flex items-center gap-2 w-full">
                                            {s.type === 'web' ? <Globe size={13} className="text-cyan-500" /> : <FileText size={13} style={{ color: theme.color }} />}
                                            <span className="text-[11px] font-bold truncate flex-1 text-left opacity-90">{s.file_name}</span>
                                            <ExternalLink size={11} className="opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: theme.color }} />
                                        </div>
                                        <div className="flex items-center gap-1.5 mt-1.5">
                                            <Bookmark size={10} className="opacity-50" />
                                            <span className={`text-[10px] font-mono font-bold truncate max-w-[120px] ${isLight ? 'text-slate-500' : 'text-white/50'}`}>{getPageInfo(s)}</span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- MAIN LAYOUT ---
const ChatView = ({
    sessions, currentId, onNewSession, onSelectSession, onRenameSession, onDeleteSession, onDeleteMessage, onPinSession,
    messages, input, setInput, onSend, onStop, loading, isGenerating, files, theme, playSFX, isLight, t, setToast, agentStatus,
    onSpeak, onStopSpeak, isSpeaking
}) => {
    const bottomRef = useRef(null);
    const [showLeft, setShowLeft] = useState(true);
    const [showRight, setShowRight] = useState(true);
    const [hybrid, setHybrid] = useState(false);
    const [selectedSources, setSelectedSources] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [localMessages, setLocalMessages] = useState([]);

    const [speakingContent, setSpeakingContent] = useState(null);

    useEffect(() => {
        if (!isSpeaking) setSpeakingContent(null);
    }, [isSpeaking]);

    useEffect(() => { setLocalMessages(messages); }, [messages]);

    const scrollToBottom = useCallback(() => {
        if (bottomRef.current) bottomRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }, []);

    useEffect(() => {
        if (isGenerating || loading || localMessages.length > 0) scrollToBottom();
    }, [localMessages, isGenerating, loading, scrollToBottom]);

    useEffect(() => {
        if (files && files.length > 0) setSelectedSources(prev => [...new Set([...prev, ...files.map(f => f.name)])]);
    }, [files]);

    const handleCopy = (text) => { navigator.clipboard.writeText(text); if (setToast) setToast("Đã sao chép!"); playSFX('click'); };
    const handleEditMessage = (content) => { setInput(content); playSFX('click'); };

    const handleSpeakToggle = (content) => {
        playSFX('click');
        if (isSpeaking && speakingContent === content) {
            if (onStopSpeak) onStopSpeak();
            setSpeakingContent(null);
        } else {
            if (onSpeak) onSpeak(content);
            setSpeakingContent(content);
        }
    };

    const handleOpenFileSource = async (fileName) => { try { playSFX('click'); const res = await axios.post(`${API_URL}/system/open_file`, { path: fileName }); if (setToast) setToast(res.data.message || `Đang mở: ${fileName}`); } catch (e) { if (setToast) setToast(`Lỗi mở file: ${fileName}`); } };

    const startEditing = (e, session) => { e.stopPropagation(); setEditingId(session.id); setEditTitle(session.title); };
    const saveTitle = (e) => { e.stopPropagation(); if (editingId && editTitle.trim()) onRenameSession(editingId, editTitle); setEditingId(null); };
    const deleteChat = (e, id) => { e.stopPropagation(); if (confirm("Xóa đoạn chat?")) onDeleteSession(id); };
    const handlePin = (e, id) => { e.stopPropagation(); onPinSession(id); playSFX('click'); };
    const handleSendWrapper = () => { onSend(hybrid, selectedSources); };
    const toggleSource = (name) => { playSFX('click'); setSelectedSources(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]); };

    const exportChat = () => {
        if (!localMessages.length) return;
        let content = `SESSION: ${sessions.find(s => s.id === currentId)?.title}\n\n`;
        localMessages.forEach(msg => content += `[${msg.role.toUpperCase()}]: ${msg.content}\n\n`);
        const element = document.createElement("a");
        const file = new Blob([content], { type: 'text/plain' });
        element.href = URL.createObjectURL(file);
        element.download = `chat_${currentId}.txt`;
        document.body.appendChild(element);
        element.click();
        playSFX('click');
    };

    return (
        <div className="h-full flex overflow-hidden pt-2 pb-2 px-2 w-full max-w-[2400px] mx-auto relative gap-3">
            <AnimatePresence>
                {showLeft && (
                    <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: 280, opacity: 1 }} exit={{ width: 0, opacity: 0 }} className={`glass-panel rounded-xl flex flex-col overflow-hidden shrink-0 shadow-xl ${isLight ? 'bg-slate-50/80 border-slate-300' : 'bg-black/20'}`}>
                        <div className={`p-4 border-b flex justify-between items-center ${isLight ? 'border-slate-200 bg-white/50' : 'border-white/10 bg-black/10'}`}>
                            <span className={`font-bold text-[11px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-white/50'}`}>{t.histo}</span>
                            <button onClick={() => setShowLeft(false)} className={`opacity-50 hover:opacity-100 transition p-1 rounded ${isLight ? 'hover:bg-slate-200' : 'hover:bg-white/10'}`}><X size={16} /></button>
                        </div>
                        <div className="p-3 pb-0">
                            <button onClick={() => { onNewSession(); playSFX('click'); }} className={`w-full py-3 rounded-xl border border-dashed flex items-center justify-center gap-2 text-xs font-bold transition-all active:scale-95 shadow-sm ${isLight ? 'border-slate-300 text-slate-700 bg-white hover:bg-slate-50' : 'border-white/20 text-white hover:bg-white/5'}`}>
                                <Plus size={14} style={{ color: theme.color }} /> {t.newChat}
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
                            {sessions.map(s => (
                                <div key={s.id} onClick={() => { onSelectSession(s.id); playSFX('click'); }} className={`group relative px-3 py-3 rounded-xl cursor-pointer text-sm flex items-center gap-3 transition-all border ${s.id === currentId ? `font-medium shadow-md` : `border-transparent opacity-80 hover:opacity-100`}`} style={{ backgroundColor: s.id === currentId ? (isLight ? '#fff' : 'rgba(255,255,255,0.08)') : 'transparent', borderColor: s.id === currentId ? (isLight ? '#cbd5e1' : 'rgba(255,255,255,0.1)') : 'transparent', color: isLight ? '#334155' : '#fff' }}>
                                    {s.id === currentId && (<div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full" style={{ backgroundColor: theme.color, boxShadow: `0 0 10px ${theme.color}` }}></div>)}
                                    {s.is_pinned ? <Pin size={14} className="text-yellow-400 fill-yellow-400 rotate-45 shrink-0 ml-1.5" /> : <MessageSquare size={14} className={`shrink-0 ml-1.5 ${s.id === currentId ? '' : 'opacity-40'}`} style={s.id === currentId ? { color: theme.color } : {}} />}
                                    {editingId === s.id ? (
                                        <input autoFocus value={editTitle} onChange={(e) => setEditTitle(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => e.key === 'Enter' && saveTitle(e)} onClick={(e) => e.stopPropagation()} className="flex-1 bg-transparent px-1 py-0.5 rounded outline-none border border-white/20 min-w-0" />
                                    ) : (
                                        <span className="flex-1 truncate" title={s.title}>{s.title || `Chat ${s.id}`}</span>
                                    )}
                                    {editingId !== s.id && (
                                        <div className={`flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity absolute right-2 p-1 rounded backdrop-blur-md shadow-xl z-20 border ${isLight ? 'bg-white/95 border-slate-200' : 'bg-black/90 border-white/10'}`}>
                                            <button onClick={(e) => handlePin(e, s.id)} className={`hover:text-yellow-400 p-1.5 rounded transition ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}><Pin size={12} /></button>
                                            <button onClick={(e) => startEditing(e, s)} className={`hover:text-blue-400 p-1.5 rounded transition ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}><Edit2 size={12} /></button>
                                            <button onClick={(e) => deleteChat(e, s.id)} className={`hover:text-red-500 p-1.5 rounded transition ${isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}><Trash2 size={12} /></button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className={`flex-1 glass-panel rounded-xl flex flex-col overflow-hidden relative shadow-2xl z-10 ${isLight ? 'bg-white/95 border-slate-300' : 'bg-black/30 border-white/10'}`}>
                <div className={`h-14 border-b flex items-center justify-between px-5 shrink-0 backdrop-blur-md relative overflow-hidden ${isLight ? 'border-slate-200 bg-slate-50/50' : 'border-white/5 bg-white/5'}`}>
                    {(loading || isGenerating) && (<motion.div initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 2, repeat: Infinity }} className="absolute bottom-0 left-0 h-[2px] z-20" style={{ backgroundColor: theme.color, boxShadow: `0 -5px 10px ${theme.color}` }} />)}
                    <div className="flex items-center gap-4 relative z-10">
                        {!showLeft && <button onClick={() => setShowLeft(true)} className={`p-2 rounded-lg transition-colors ${isLight ? 'hover:bg-slate-200' : 'hover:bg-white/10'}`}><ChevronLeft size={18} /></button>}
                        <div className="flex items-center gap-3">
                            <span className={`font-bold truncate max-w-[300px] text-base ${isLight ? 'text-slate-800' : 'text-white'}`}>{sessions.find(s => s.id === currentId)?.title || 'Trợ lý ảo'}</span>
                            <div className={`h-4 w-[1px] ${isLight ? 'bg-slate-300' : 'bg-white/20'}`}></div>
                            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${hybrid ? (isLight ? 'bg-green-50 border-green-200 text-green-600' : 'bg-green-500/10 border-green-500/30 text-green-400') : (isLight ? 'bg-slate-100 border-slate-200 text-slate-500' : 'bg-white/5 border-white/10 text-white/40')}`}>
                                {hybrid ? <Zap size={10} fill="currentColor" /> : <ShieldCheck size={10} />}
                                {hybrid ? 'Hybrid' : 'Strict'}
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 relative z-10">
                        <button onClick={exportChat} className={`p-2 rounded-lg transition-colors ${isLight ? 'hover:bg-slate-200 text-slate-500' : 'hover:bg-white/10 text-white/70'}`} title={t.saveTXT}><Download size={18} /></button>
                        {!showRight && <button onClick={() => setShowRight(true)} className={`p-2 rounded-lg transition-colors ${isLight ? 'hover:bg-slate-200 text-slate-500' : 'hover:bg-white/10 text-white/70'}`}><ChevronRight size={18} /></button>}
                    </div>
                </div>

                <div className={`flex-1 overflow-y-auto p-4 md:p-8 space-y-8 custom-scrollbar scroll-smooth ${isLight ? 'bg-slate-50/30' : ''}`}>
                    {localMessages.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center opacity-50 gap-6 select-none animate-fade-in-up">
                            <div className={`p-6 rounded-full border shadow-2xl ${isLight ? 'bg-white border-slate-200 shadow-slate-200' : 'bg-white/5 border-white/10'}`}><Sparkles size={48} strokeWidth={1} style={{ color: theme.color }} /></div>
                            <div className="text-center"><p className={`font-display tracking-widest font-bold text-l mb-2 ${isLight ? 'text-slate-500' : 'text-white/80'}`}>{t.greeting}</p><p className={`text-sm ${isLight ? 'text-slate-400' : 'text-white/40'}`}>{t.loi}</p></div>
                        </div>
                    )}
                    {localMessages.map((msg, i) => (
                        <MessageBubble
                            key={i}
                            index={i}
                            msg={msg}
                            isLast={i === localMessages.length - 1}
                            theme={theme}
                            isLight={isLight}
                            onCopy={handleCopy}
                            onEdit={handleEditMessage}
                            onDelete={onDeleteMessage}
                            onOpenFile={handleOpenFileSource}
                            onSpeak={handleSpeakToggle}
                            isSpeakingThis={isSpeaking && speakingContent === msg.content}
                        />
                    ))}
                    {/* [FIXED] TRUYỀN MODE VÀO ĐÂY */}
                    {loading && !isGenerating && (
                        <ThinkingIndicator
                            theme={theme}
                            isLight={isLight}
                            mode={hybrid ? 'hybrid' : 'strict'}
                        />
                    )}
                    <div ref={bottomRef} className="h-4" />
                </div>

                <div className={`p-5 pt-0 ${isLight ? 'bg-gradient-to-t from-slate-100/50 to-transparent' : 'bg-gradient-to-t from-black/20 to-transparent'}`}>
                    <ChatInput input={input} setInput={setInput} onSend={handleSendWrapper} onStop={onStop} isGenerating={isGenerating} loading={loading} isLight={isLight} theme={theme} t={t} playSFX={playSFX} />
                </div>
            </div>

            <AnimatePresence>
                {showRight && (
                    <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: 260, opacity: 1 }} exit={{ width: 0, opacity: 0 }} className={`glass-panel rounded-xl flex flex-col overflow-hidden shrink-0 shadow-xl ${isLight ? 'bg-slate-50/80 border-slate-300' : 'bg-black/20'}`}>
                        <div className={`p-4 border-b flex justify-between items-center ${isLight ? 'border-slate-200 bg-white/50' : 'border-white/10 bg-black/10'}`}>
                            <span className={`font-bold text-[11px] uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-white/50'}`}>{t.sourceFilter}</span>
                            <button onClick={() => setShowRight(false)} className={`opacity-50 hover:opacity-100 transition p-1 rounded ${isLight ? 'hover:bg-slate-200' : 'hover:bg-white/10'}`}><X size={16} /></button>
                        </div>
                        <div className="p-3 border-b border-transparent">
                            <button onClick={() => setHybrid(!hybrid)} className={`w-full relative h-10 rounded-lg border overflow-hidden flex items-center transition-all shadow-sm ${isLight ? 'bg-white border-slate-300' : 'bg-black/40 border-white/10'}`}>
                                <div className={`absolute top-0 bottom-0 w-1/2 transition-all duration-300 ease-out ${isLight ? 'bg-slate-800' : 'bg-white'}`} style={{ left: hybrid ? '50%' : '0%', opacity: 0.1 }}></div>
                                <div className={`flex-1 z-10 flex items-center justify-center gap-2 text-[10px] font-bold uppercase transition-colors duration-300 ${!hybrid ? (isLight ? 'text-slate-800' : 'text-white') : 'opacity-40'}`}><ShieldCheck size={12} /> Strict</div>
                                <div className={`flex-1 z-10 flex items-center justify-center gap-2 text-[10px] font-bold uppercase transition-colors duration-300 ${hybrid ? 'text-green-500' : 'opacity-40'}`}><Zap size={12} /> Hybrid</div>
                                <div className="absolute bottom-0 h-[2px] w-1/2 bg-current transition-all duration-300" style={{ left: hybrid ? '50%' : '0%', color: hybrid ? '#4ade80' : theme.color }}></div>
                            </button>
                        </div>
                        <div className={`p-2 flex gap-2 border-b ${isLight ? 'border-slate-200' : 'border-white/5'}`}>
                            <button onClick={() => setSelectedSources(files.map(f => f.name))} className={`flex-1 py-1.5 text-[10px] font-bold border rounded-lg transition-colors ${isLight ? 'border-slate-200 text-slate-600 hover:bg-slate-100' : 'border-white/10 text-white/60 hover:bg-white/5'}`}>{t.chatSelect}</button>
                            <button onClick={() => setSelectedSources([])} className={`flex-1 py-1.5 text-[10px] font-bold border rounded-lg transition-colors ${isLight ? 'border-slate-200 text-slate-600 hover:bg-slate-100' : 'border-white/10 text-white/60 hover:bg-white/5'}`}>{t.chatUnselect}</button>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                            {files.map(f => (
                                <div key={f.name} onClick={() => toggleSource(f.name)} className={`px-3 py-2.5 rounded-lg cursor-pointer text-xs flex items-center gap-3 transition-all ${selectedSources.includes(f.name) ? (isLight ? 'bg-slate-100 font-medium border-slate-200' : 'bg-white/10 font-medium border-white/10') : (isLight ? 'opacity-60 hover:opacity-100 hover:bg-slate-50' : 'opacity-60 hover:opacity-100 hover:bg-white/5')} border border-transparent`} style={{ color: isLight ? '#0f172a' : '#fff' }}>
                                    {selectedSources.includes(f.name) ? <CheckSquare size={14} style={{ color: theme.color }} /> : <Square size={14} className="opacity-40" />}
                                    <div className="flex flex-col overflow-hidden">
                                        <span className="truncate w-full">{f.name}</span>
                                        <span className={`text-[9px] ${isLight ? 'opacity-50' : 'opacity-40'}`}>{f.size} • {f.type}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ChatView;