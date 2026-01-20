import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
    Search, RefreshCw, RotateCw, Folder, FileText, File, Trash2, FolderOpen,
    UploadCloud, Loader2, Globe, HardDrive, X, Plus, Link as LinkIcon,
    Database, CheckCircle, AlertCircle, Clock, Upload // <-- Thêm Upload icon cho DragDrop
} from 'lucide-react';
import axios from 'axios';
// 👇 Đường dẫn chuẩn dựa trên ảnh cấu trúc thư mục bạn gửi (src/utils/constants.js)
import { API_URL } from '../constants';

const DataView = ({ files, onUpload, onRebuild, onRefresh, theme, isLight, t, setToast, playSFX }) => {
    const [search, setSearch] = useState("");
    const [filterType, setFilterType] = useState("all");
    const fileRef = useRef(null);
    const folderRef = useRef(null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [uploading, setUploading] = useState(false);

    // 👇 STATE CHO KÉO THẢ (DRAG & DROP)
    const [dragActive, setDragActive] = useState(false);

    // --- MODAL STATES ---
    const [showWebModal, setShowWebModal] = useState(false);
    const [showSourceModal, setShowSourceModal] = useState(false);

    // 🔥 AUTO REFRESH (POLLING) 🔥
    useEffect(() => {
        const interval = setInterval(() => {
            onRefresh();
        }, 2000);
        return () => clearInterval(interval);
    }, [onRefresh]);

    // --- HANDLERS ---

    // Xử lý kéo thả
    const handleDrag = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
        else if (e.type === "dragleave") setDragActive(false);
    };

    const handleDrop = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            await processFiles(e.dataTransfer.files);
        }
    };

    const handleFileChange = async (e) => {
        if (e.target.files.length > 0) {
            await processFiles(e.target.files);
        }
    };

    // Hàm xử lý upload chung
    const processFiles = async (fileList) => {
        setUploading(true);
        playSFX('click');
        try {
            await onUpload({ type: 'file', files: Array.from(fileList) });
            onRefresh(); // Refresh ngay để thấy trạng thái Processing
        } catch (e) {
            setToast("Lỗi upload file");
        } finally {
            setUploading(false);
        }
    };

    const handleRefreshClick = async () => {
        setIsRefreshing(true);
        await onRefresh();
        playSFX('click');
        setToast(t.refresh ? (t.refresh + "...") : "Đang làm mới...");
        setTimeout(() => setIsRefreshing(false), 800);
    };

    const handleOpenDataFolder = async () => {
        try {
            await axios.post(`${API_URL}/system/open_folder`);
            setToast("Đã mở thư mục Data");
            playSFX('click');
        } catch (e) { setToast("Lỗi mở thư mục"); }
    };

    const handleOpenFile = async (path) => {
        try {
            await axios.post(`${API_URL}/system/open_file`, { path });
            setToast("Đang mở file...");
            playSFX('click');
        } catch (e) { setToast("Không tìm thấy file trên ổ cứng"); }
    };

    const handleDeleteFile = async (e, filename) => {
        e.stopPropagation();
        if (!window.confirm(`${t.delete_confirm || "Xóa file"} "${filename}"?`)) return;
        try {
            await axios.post(`${API_URL}/delete`, { filename });
            playSFX('delete');
            setToast(`Đã xóa ${filename}`);
            onRefresh();
        } catch (error) { setToast("Lỗi khi xóa file"); }
    };

    // Filter Logic
    const filteredItems = useMemo(() => {
        let items = files || [];
        if (search) {
            items = items.filter(f =>
                (f.name || "").toLowerCase().includes(search.toLowerCase()) ||
                (f.path || "").toLowerCase().includes(search.toLowerCase())
            );
        }
        if (filterType !== 'all') {
            items = items.filter(f => (f.type || "").toLowerCase() === filterType.toLowerCase());
        }
        return items;
    }, [files, search, filterType]);

    const formatDate = (dateStr) => {
        if (!dateStr || dateStr === "-") return "-";
        return dateStr;
    };

    const renderStatus = (status) => {
        const s = status ? status.toLowerCase() : "";
        if (s === 'processing') {
            return <div className="flex items-center gap-2 text-yellow-500 font-bold text-[10px] uppercase animate-pulse"><Loader2 size={12} className="animate-spin" /> {t.Processing || "Processing"}</div>;
        }
        if (s === 'ready') {
            return <div className="flex items-center gap-2 text-green-500 font-bold text-[10px] uppercase"><CheckCircle size={12} /> {t.Ready || "Ready"}</div>;
        }
        if (s === 'missing') {
            return <div className="flex items-center gap-2 text-red-500 font-bold text-[10px] uppercase"><AlertCircle size={12} /> {t.Missing || "Missing"}</div>;
        }
        return <div className="flex items-center gap-2 text-slate-400 font-bold text-[10px] uppercase"><Clock size={12} /> {t.Pending || "Pending"}</div>;
    };

    return (
        <div className="h-full flex flex-col px-4 pt-4 pb-4 gap-4 max-w-7xl mx-auto w-full min-h-0 relative">
            <div className={`flex-1 glass-panel rounded-2xl flex flex-col overflow-hidden shadow-2xl border transition-colors duration-300 ${isLight ? 'bg-white/80 border-slate-200' : 'bg-black/40 border-white/10'}`}>

                {/* --- HEADER --- */}
                <div className={`flex p-4 gap-4 items-center justify-between shrink-0 ${isLight ? 'bg-slate-50/80 border-b border-slate-200' : 'bg-white/5 border-b border-white/10'}`}>
                    <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl shadow-sm ${isLight ? 'bg-white text-slate-700' : 'bg-white/10 text-white'}`}>
                            <DatabaseIcon theme={theme} />
                        </div>
                        <div>
                            <h3 className={`font-bold text-lg leading-tight ${isLight ? 'text-slate-800' : 'text-white'}`}>
                                {t.ingest || "KHO DỮ LIỆU"}
                            </h3>
                            <div className={`text-xs font-mono font-medium flex items-center gap-2 ${isLight ? 'text-slate-500' : 'text-white/40'}`}>
                                <Database size={12} />
                                {files.length} {t.indexed}
                            </div>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <input type="file" hidden ref={fileRef} onChange={handleFileChange} multiple />
                        <input type="file" hidden ref={folderRef} onChange={handleFileChange} webkitdirectory="" directory="" />

                        <div className={`flex items-center p-1 rounded-xl border ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10'}`}>
                            <button onClick={() => setShowWebModal(true)} className={`p-2 rounded-lg transition-all hover:scale-110 active:scale-95 ${isLight ? 'hover:bg-white text-slate-600 hover:text-blue-600' : 'hover:bg-white/10 text-gray-300 hover:text-blue-400'}`} title={t.importurl || "Nhập từ Web URL"}>
                                <Globe size={18} />
                            </button>
                            <div className="w-px h-4 bg-current opacity-10 mx-1"></div>
                            <button onClick={() => setShowSourceModal(true)} className={`p-2 rounded-lg transition-all hover:scale-110 active:scale-95 ${isLight ? 'hover:bg-white text-slate-600 hover:text-purple-600' : 'hover:bg-white/10 text-gray-300 hover:text-purple-400'}`} title="Quản lý Nguồn Dữ liệu">
                                <HardDrive size={18} />
                            </button>
                            <div className="w-px h-4 bg-current opacity-10 mx-1"></div>
                            <button onClick={handleOpenDataFolder} className={`p-2 rounded-lg transition-all hover:scale-110 active:scale-95 ${isLight ? 'hover:bg-white text-slate-600 hover:text-orange-600' : 'hover:bg-white/10 text-gray-300 hover:text-orange-400'}`} title="Mở thư mục Data">
                                <FolderOpen size={18} />
                            </button>
                        </div>

                        <button onClick={() => folderRef.current?.click()} className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all hover:-translate-y-0.5 active:translate-y-0 ${isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-white/10 text-white hover:bg-white/20'}`}>
                            <UploadCloud size={16} /> {t.uploadfolder || "FOLDER"}
                        </button>

                        <button onClick={() => fileRef.current?.click()} className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all hover:-translate-y-0.5 active:translate-y-0 text-black shadow-lg shadow-orange-500/20`} style={{ background: theme.color }}>
                            {uploading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                            {uploading ? "UPLOADING..." : (t.uploadfile || "FILE")}
                        </button>
                    </div>
                </div>

                {/* --- TOOLBAR --- */}
                <div className={`flex items-center gap-4 p-3 border-b backdrop-blur-md ${isLight ? 'border-slate-200 bg-white/50' : 'border-white/5 bg-black/20'}`}>
                    <div className="flex items-center gap-2 flex-1">
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border w-full max-w-md focus-within:ring-2 transition-all ${isLight ? 'border-slate-200 bg-white ring-orange-100' : 'border-white/10 bg-black/20 ring-white/10'}`}>
                            <Search size={16} className="opacity-40" />
                            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t.search || "Tìm kiếm..."} className={`bg-transparent outline-none text-sm flex-1 font-medium placeholder:opacity-40 ${isLight ? 'text-slate-800' : 'text-white'}`} />
                        </div>

                        <select
                            value={filterType}
                            onChange={e => setFilterType(e.target.value)}
                            className={`
                                appearance-none border rounded-xl text-xs font-bold px-3 py-2 outline-none cursor-pointer transition-colors
                                ${isLight
                                    ? 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                                    : 'border-white/10 text-gray-300 bg-black/40 hover:bg-white/10'
                                }
                            `}
                        >
                            <option value="all" className={isLight ? 'text-black bg-white' : 'text-white bg-gray-900'}>{t.alltype || "ALL TYPES"}</option>
                            <option value="pdf" className={isLight ? 'text-black bg-white' : 'text-white bg-gray-900'}>PDF</option>
                            <option value="docx" className={isLight ? 'text-black bg-white' : 'text-white bg-gray-900'}>WORD</option>
                            <option value="xlsx" className={isLight ? 'text-black bg-white' : 'text-white bg-gray-900'}>EXCEL</option>
                            <option value="jpg" className={isLight ? 'text-black bg-white' : 'text-white bg-gray-900'}>{t.imgs || "IMAGES"}</option>
                            <option value="web" className={isLight ? 'text-black bg-white' : 'text-white bg-gray-900'}>WEB</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <button onClick={handleRefreshClick} className={`p-2 rounded-lg hover:bg-black/5 transition-all ${isLight ? 'text-slate-500 hover:text-blue-600' : 'text-gray-400 hover:text-blue-400 hover:bg-white/10'}`}>
                            <RefreshCw size={18} className={isRefreshing ? "animate-spin" : ""} />
                        </button>
                        <button onClick={onRebuild} className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors font-bold text-xs border ${isLight ? 'bg-red-50 text-red-600 border-red-100 hover:bg-red-100' : 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20'}`}>
                            <RotateCw size={14} /> {t.rebuildDB || "REBUILD"}
                        </button>
                    </div>
                </div>

                {/* --- TABLE LIST WITH DRAG & DROP ZONE --- */}
                <div
                    className={`flex-1 overflow-y-auto custom-scrollbar relative ${isLight ? 'bg-slate-50/30' : 'bg-black/10'}`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                >
                    {/* 🔥 OVERLAY KÉO THẢ (Đã thêm lại) 🔥 */}
                    {dragActive && (
                        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-indigo-500/80 backdrop-blur-sm text-white animate-in fade-in zoom-in duration-200">
                            <Upload size={64} className="mb-4 animate-bounce" />
                            <h3 className="text-2xl font-bold">Thả file vào đây</h3>
                            <p className="opacity-80">Để thêm vào kho dữ liệu ngay lập tức</p>
                        </div>
                    )}

                    {/* Table Header */}
                    <div className={`grid grid-cols-12 gap-4 px-5 py-3 text-[10px] font-extrabold uppercase tracking-widest opacity-60 select-none sticky top-0 z-10 backdrop-blur-md ${isLight ? 'text-slate-500 bg-slate-50/80' : 'text-gray-400 bg-black/20'}`}>
                        <div className="col-span-5">{t.fileName || "File Name"}</div>
                        <div className="col-span-1">{t.type || "Type"}</div>
                        <div className="col-span-1">{t.size || "Size"}</div>
                        <div className="col-span-3">{t.path || "Path"}</div>
                        <div className="col-span-2 text-right">{t.status || "Status"}</div>
                    </div>

                    {/* Table Body */}
                    {filteredItems.map((item, i) => {
                        const isProcessing = item.status && item.status.toLowerCase() === 'processing';
                        return (
                            <div
                                key={(item.path || "unknown") + i}
                                onDoubleClick={() => handleOpenFile(item.path)}
                                className={`grid grid-cols-12 gap-4 items-center px-5 py-3.5 border-b text-sm transition-all cursor-pointer group relative
                                    ${isLight ? 'border-slate-100 hover:bg-white hover:shadow-sm text-slate-700' : 'border-white/5 hover:bg-white/5 text-gray-300'}
                                    ${isProcessing ? 'bg-yellow-500/5' : ''}
                                `}
                            >
                                <div className="col-span-5 flex items-center gap-3 overflow-hidden">
                                    {getFileIcon(item.type)}
                                    <div className="flex flex-col overflow-hidden">
                                        <span className={`truncate font-semibold transition-colors ${isLight ? 'group-hover:text-blue-600' : 'group-hover:text-blue-400'}`} title={item.name}>{item.name}</span>
                                        <span className="text-[10px] opacity-40 font-mono truncate">{formatDate(item.date)}</span>
                                    </div>
                                </div>
                                <div className="col-span-1"><span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getTypeColor(item.type, isLight)}`}>{item.type || "?"}</span></div>
                                <div className="col-span-1 text-xs opacity-60 font-mono">{item.size || "-"}</div>
                                <div className="col-span-3 text-xs opacity-40 truncate font-mono" title={item.path}>{item.path}</div>
                                <div className="col-span-2 flex items-center justify-end gap-3">
                                    {renderStatus(item.status)}
                                    <button onClick={(e) => handleDeleteFile(e, item.name)} className={`opacity-0 group-hover:opacity-100 p-1.5 rounded-md transition-all hover:scale-110 ${isLight ? 'hover:bg-red-100 text-red-500' : 'hover:bg-white/20 text-red-400'}`}><Trash2 size={14} /></button>
                                </div>
                            </div>
                        );
                    })}

                    {filteredItems.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center opacity-40 gap-4 min-h-[300px]">
                            <div className={`p-6 rounded-full ${isLight ? 'bg-slate-100' : 'bg-white/5'}`}><FolderOpen size={48} strokeWidth={1} /></div>
                            <p className="text-sm font-medium">{files.length === 0 ? (t.noFiles || "Chưa có dữ liệu.") : (t.noResult || "Không tìm thấy kết quả.")}</p>
                        </div>
                    )}
                </div>
            </div>

            {/* --- MODALS --- */}
            {showWebModal && <WebImportModal onClose={() => setShowWebModal(false)} isLight={isLight} theme={theme} onSuccess={onRefresh} setToast={setToast} />}
            {showSourceModal && <SourceManagerModal onClose={() => setShowSourceModal(false)} isLight={isLight} theme={theme} onUpdate={onRefresh} setToast={setToast} />}
        </div>
    );
};

// --- HELPER FUNCTIONS ---
const DatabaseIcon = ({ theme }) => <Folder className="text-current" style={{ color: theme.color }} size={24} />;

const getFileIcon = (type) => {
    if (!type) return <File className="text-gray-400 shrink-0" size={18} />;
    const t = type.toLowerCase();
    if (t === 'pdf') return <FileText className="text-red-500 shrink-0" size={18} />;
    if (t.includes('doc')) return <FileText className="text-blue-500 shrink-0" size={18} />;
    if (t.includes('xls') || t === 'csv') return <FileText className="text-green-500 shrink-0" size={18} />;
    if (['jpg', 'png', 'jpeg', 'gif'].includes(t)) return <File className="text-purple-500 shrink-0" size={18} />;
    if (t === 'web') return <Globe className="text-blue-400 shrink-0" size={18} />;
    return <File className="text-gray-400 shrink-0" size={18} />;
};

const getTypeColor = (type, isLight) => {
    if (!type) return isLight ? "bg-gray-100 text-gray-500 border-gray-200" : "bg-white/10 text-gray-400 border-white/10";
    const t = type.toLowerCase();
    if (t === 'pdf') return isLight ? "bg-red-50 text-red-600 border-red-100" : "bg-red-500/10 text-red-400 border-red-500/20";
    if (t.includes('doc')) return isLight ? "bg-blue-50 text-blue-600 border-blue-100" : "bg-blue-500/10 text-blue-400 border-blue-500/20";
    if (t.includes('xls')) return isLight ? "bg-green-50 text-green-600 border-green-100" : "bg-green-500/10 text-green-400 border-green-500/20";
    if (t === 'web') return isLight ? "bg-sky-50 text-sky-600 border-sky-100" : "bg-sky-500/10 text-sky-400 border-sky-500/20";
    return isLight ? "bg-slate-100 text-slate-500 border-slate-200" : "bg-white/10 text-gray-400 border-white/10";
};

// --- MODALS ---
const WebImportModal = ({ onClose, isLight, theme, onSuccess, setToast }) => {
    const [url, setUrl] = useState("");
    const [loading, setLoading] = useState(false);
    const handleImport = async () => {
        if (!url) return;
        setLoading(true);
        try {
            const res = await axios.post(`${API_URL}/import/web`, { url });
            if (res.data.status === "success") { setToast(`Đã nhập: ${res.data.title}`); onSuccess(); onClose(); }
        } catch (e) { setToast("Lỗi nhập Web: " + (e.response?.data?.detail || e.message)); } finally { setLoading(false); }
    };
    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className={`w-full max-w-md rounded-2xl shadow-2xl p-6 transform transition-all scale-100 ${isLight ? 'bg-white' : 'bg-gray-900 border border-white/10'}`}>
                <div className="flex justify-between items-center mb-6"><h3 className={`font-bold text-xl flex items-center gap-2 ${isLight ? 'text-slate-800' : 'text-white'}`}><Globe className="text-blue-500" /> Nhập từ Web</h3><button onClick={onClose} className="opacity-50 hover:opacity-100 transition-opacity"><X size={20} /></button></div>
                <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border mb-6 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-black/30 border-white/10'}`}><LinkIcon size={18} className="opacity-40" /><input autoFocus value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/bai-viet..." className="bg-transparent outline-none flex-1 text-sm font-medium" /></div>
                <div className="flex justify-end gap-3"><button onClick={onClose} className={`px-4 py-2 rounded-xl text-sm font-bold ${isLight ? 'text-slate-500 hover:bg-slate-100' : 'text-gray-400 hover:bg-white/5'}`}>Hủy</button><button onClick={handleImport} disabled={loading || !url} className="px-6 py-2 rounded-xl text-sm font-bold text-white shadow-lg transition-transform active:scale-95 disabled:opacity-50 flex items-center gap-2" style={{ background: theme.color }}>{loading && <Loader2 size={14} className="animate-spin" />} {loading ? "Đang tải..." : "Bắt đầu Import"}</button></div>
            </div>
        </div>
    );
};

const SourceManagerModal = ({ onClose, isLight, theme, onUpdate, setToast }) => {
    const [sources, setSources] = useState([]);
    const [newPath, setNewPath] = useState("");
    const [loading, setLoading] = useState(false);
    useEffect(() => { loadSources(); }, []);
    const loadSources = async () => { try { const res = await axios.get(`${API_URL}/sources`); setSources(res.data); } catch (e) { console.error(e); } };
    const handleAdd = async () => {
        if (!newPath) return;
        setLoading(true);
        try { await axios.post(`${API_URL}/sources`, { path: newPath }); setToast("Đã thêm nguồn mới"); setNewPath(""); loadSources(); onUpdate(); } catch (e) { setToast("Lỗi: " + (e.response?.data?.detail || "Đường dẫn không hợp lệ")); } finally { setLoading(false); }
    };
    const handleRemove = async (path) => { if (!window.confirm("Gỡ bỏ thư mục này?")) return; try { await axios.post(`${API_URL}/sources/remove`, { path }); loadSources(); onUpdate(); } catch (e) { setToast("Không thể xóa nguồn mặc định"); } };
    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className={`w-full max-w-lg rounded-2xl shadow-2xl p-6 flex flex-col max-h-[80vh] ${isLight ? 'bg-white' : 'bg-gray-900 border border-white/10'}`}>
                <div className="flex justify-between items-center mb-6 shrink-0"><h3 className={`font-bold text-xl flex items-center gap-2 ${isLight ? 'text-slate-800' : 'text-white'}`}><HardDrive className="text-purple-500" /> Quản lý Nguồn</h3><button onClick={onClose} className="opacity-50 hover:opacity-100 transition-opacity"><X size={20} /></button></div>
                <div className="flex-1 overflow-y-auto custom-scrollbar mb-6 pr-2 space-y-3">{sources.map((src, i) => (<div key={i} className={`flex items-center justify-between p-3 rounded-xl border group ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'}`}><div className="flex items-center gap-3 overflow-hidden"><Folder className="shrink-0 opacity-50" size={18} /><span className="text-xs font-mono truncate" title={src}>{src}</span></div><button onClick={() => handleRemove(src)} className={`p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all ${isLight ? 'hover:bg-red-100 text-red-500' : 'hover:bg-white/10 text-red-400'}`}><Trash2 size={14} /></button></div>))}</div>
                <div className="shrink-0 pt-4 border-t border-white/10"><div className="flex gap-2"><div className={`flex items-center px-3 py-2 rounded-xl border flex-1 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-black/30 border-white/10'}`}><input value={newPath} onChange={e => setNewPath(e.target.value)} placeholder="Nhập đường dẫn thư mục..." className="bg-transparent outline-none flex-1 text-sm" /></div><button onClick={handleAdd} disabled={loading || !newPath} className="p-3 rounded-xl text-white shadow-lg transition-transform active:scale-95 disabled:opacity-50" style={{ background: theme.color }}>{loading ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}</button></div></div>
            </div>
        </div>
    );
};

export default DataView;