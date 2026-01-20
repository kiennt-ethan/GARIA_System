import React from 'react';
import { motion } from 'framer-motion';
import { Home, Database, MessageSquare, Settings, BrainCircuit, Wifi, ServerCrash } from 'lucide-react';
import { APP_VERSION, TRANSLATIONS, ALIEN_AVATAR } from '../constants';

// Helper tạo màu shadow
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

const HUD = ({ activeTab, setActiveTab, user, theme, lang, playSFX, isConnected, isLight }) => {
    const t = TRANSLATIONS[lang];
    const tabs = [
        { id: 'home', icon: Home, label: t.home },
        { id: 'data', icon: Database, label: t.ingest },
        { id: 'chat', icon: MessageSquare, label: t.oracle },
        { id: 'settings', icon: Settings, label: t.settings }
    ];

    // --- 1. Tinh chỉnh Container ---
    const containerClass = isLight
        ? 'bg-white/70 border-b border-white/40 shadow-sm backdrop-blur-xl'
        : 'bg-black/40 border-b border-white/5 shadow-md backdrop-blur-xl';

    const tabContainerClass = isLight
        ? 'bg-slate-900/5 border border-slate-200/50 p-1'
        : 'bg-white/5 border border-white/10 p-1';

    return (
        <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className={`fixed top-0 left-0 right-0 h-16 z-50 flex items-center justify-between px-4 md:px-6 transition-all duration-500 ${containerClass}`}
        >
            {/* LOGO AREA */}
            <motion.div
                whileHover={{ scale: 1.02 }}
                className="flex items-center gap-3 cursor-pointer group"
                onClick={() => { setActiveTab('home'); playSFX('click'); }}
            >
                <div className={`relative p-1.5 rounded-xl border transition-all duration-500 ${isLight ? 'bg-white/50 border-slate-200 group-hover:bg-white' : 'bg-white/5 border-white/10 group-hover:bg-white/10'}`}>
                    <BrainCircuit size={24} style={{ color: theme.color }} className="transition-transform duration-500 group-hover:rotate-180" />
                </div>
                <div className="leading-none hidden sm:block">
                    <h1 className={`font-display font-black text-xl tracking-[0.2em] transition-colors ${isLight ? 'text-slate-900' : 'text-white'}`}>
                        GARIA
                    </h1>
                    <span className={`text-[9px] font-mono font-bold tracking-widest flex items-center gap-1 ${isLight ? 'text-slate-500' : 'text-white/50'}`}>
                        SYSTEM {APP_VERSION}
                        <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></span>
                    </span>
                </div>
            </motion.div>

            {/* CENTER TABS (PILL SHAPE) */}
            <div className={`flex items-center rounded-full backdrop-blur-md shadow-inner gap-1 ${tabContainerClass}`}>
                {tabs.map((item) => {
                    const isActive = activeTab === item.id;

                    // --- 3. Style động cho Tab Active (ĐÚNG YÊU CẦU CỦA BẠN) ---
                    const activeStyle = isActive ? {
                        // Light Mode: Tint nhẹ (giữ nguyên vì bạn khen tốt)
                        // Dark Mode: Dùng theme color nhưng thêm 'inset shadow' trắng để làm nhạt màu nền đi -> Tạo hiệu ứng kính phát sáng.
                        backgroundColor: isLight ? hexToRgba(theme.color, 0.1) : theme.color,

                        // Viền: Sáng hơn chút để nổi khối
                        borderColor: isLight ? hexToRgba(theme.color, 0.3) : 'rgba(255,255,255,0.3)',

                        // CHỮ MÀU ĐEN (Quan trọng): Tạo tương phản mạnh trên nền sáng/neon
                        color: isLight ? '#0f172a' : '#000000',

                        // Hiệu ứng:
                        // Light: Bóng đổ nhẹ màu theme.
                        // Dark: Bóng ngoài (Glow) + Bóng trong (Inset white) để làm nhạt nền.
                        boxShadow: isLight
                            ? `0 2px 12px -2px ${hexToRgba(theme.color, 0.2)}`
                            : `0 0 20px -5px ${hexToRgba(theme.color, 0.5)}, inset 0 0 15px rgba(255,255,255,0.4)`
                    } : {};

                    // Class cho tab không active
                    const inactiveClass = isLight
                        ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/5 border-transparent'
                        : 'text-white/60 hover:text-white hover:bg-white/10 border-transparent';

                    return (
                        <motion.button
                            key={item.id}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onMouseEnter={() => playSFX('hover')}
                            onClick={() => { setActiveTab(item.id); playSFX('click'); }}
                            className={`
                                relative px-4 py-2 rounded-full flex items-center gap-2 text-[10px] md:text-xs font-display tracking-wide transition-all duration-300 border font-bold
                                ${isActive ? '' : inactiveClass}
                            `}
                            style={activeStyle}
                        >
                            <item.icon size={16} strokeWidth={isActive ? 2.5 : 2} />
                            <span className={`${isActive ? 'inline-block' : 'hidden md:inline-block'} transition-all`}>
                                {item.label}
                            </span>
                        </motion.button>
                    );
                })}
            </div>

            {/* RIGHT STATUS & PROFILE */}
            <div className="flex items-center gap-4">
                <div className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-bold tracking-wider backdrop-blur-sm transition-colors ${isConnected
                    ? (isLight ? 'bg-green-50/80 border-green-200 text-green-800' : 'bg-green-500/10 border-green-500/20 text-green-400')
                    : (isLight ? 'bg-red-50/80 border-red-200 text-red-800' : 'bg-red-500/10 border-red-500/20 text-red-400')
                    }`}>
                    {isConnected ? <Wifi size={12} strokeWidth={3} /> : <ServerCrash size={12} strokeWidth={3} />}
                    {isConnected ? 'ONLINE' : 'OFFLINE'}
                </div>

                <motion.button
                    whileHover={{ scale: 1.1, rotate: 5 }}
                    onClick={() => setActiveTab('settings')}
                    className="relative group"
                >
                    <div
                        className={`w-10 h-10 rounded-full border-2 overflow-hidden transition-all p-0.5 ${isLight ? 'bg-white/80 border-slate-200' : 'bg-black border-white/20'}`}
                        style={{ borderColor: activeTab === 'settings' ? theme.color : undefined }}
                    >
                        <img src={user.avatar} className="w-full h-full rounded-full object-cover" alt="User" onError={(e) => e.target.src = ALIEN_AVATAR} />
                    </div>
                    <div
                        className="absolute -inset-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-sm -z-10"
                        style={{ background: theme.color, opacity: isLight ? 0.3 : 0.6 }}
                    />
                </motion.button>
            </div>
        </motion.div>
    );
};

export default HUD;