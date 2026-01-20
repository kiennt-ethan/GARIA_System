import React, { useState } from 'react';
import { motion, useSpring, useMotionValue, useTransform } from 'framer-motion';
import { Github, Cloud, BrainCircuit, ChevronRight, RefreshCw, HardDrive, Sun, Moon } from 'lucide-react';
import { TRANSLATIONS, DEV_INFO } from '../constants';

// Helper tạo màu shadow
const hexToRgba = (hex, alpha) => {
    if (!hex) return `rgba(255,255,255,${alpha})`;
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

const HomeView = ({ theme, lang, isLight, user, playSFX, toggleTheme }) => {
    const t = TRANSLATIONS[lang];
    const [warpSpeed, setWarpSpeed] = useState(1);
    const [isRebooting, setIsRebooting] = useState(false);

    // --- 3D Parallax Logic ---
    const x = useMotionValue(0);
    const y = useMotionValue(0);

    // Physics mượt mà hơn
    const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [20, -20]), { stiffness: 100, damping: 30 });
    const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-20, 20]), { stiffness: 100, damping: 30 });

    const handleMouseMove = (e) => {
        const rect = document.body.getBoundingClientRect();
        const width = rect.width;
        const height = rect.height;
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const xPct = mouseX / width - 0.5;
        const yPct = mouseY / height - 0.5;
        x.set(xPct);
        y.set(yPct);
    };

    // Chức năng Đổi Theme (Khi bấm vào Lõi)
    const handleCoreClick = () => {
        playSFX('scan');
        setWarpSpeed(20); // Tăng tốc xoay điên cuồng
        setTimeout(() => {
            toggleTheme();
            setWarpSpeed(1); // Trả về bình thường
        }, 600);
    };

    // Chức năng F5 Reboot
    const handleSystemReboot = () => {
        playSFX('scan');
        setIsRebooting(true);
        setTimeout(() => {
            window.location.reload();
        }, 1500);
    };

    return (
        <div
            className="h-full w-full flex items-center justify-center relative overflow-hidden perspective-1000 px-4 md:px-12"
            onMouseMove={handleMouseMove}
        >
            {/* Màn chắn khi Reboot */}
            {isRebooting && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 z-50 bg-black flex items-center justify-center backdrop-blur-xl"
                >
                    <div className="text-center space-y-4">
                        <RefreshCw size={64} className="animate-spin text-white mx-auto" />
                        <h2 className="text-2xl font-mono font-bold text-white tracking-widest animate-pulse">SYSTEM REBOOTING...</h2>
                    </div>
                </motion.div>
            )}

            <div className="max-w-7xl w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center relative z-10">

                {/* LEFT CONTENT */}
                <motion.div
                    initial={{ x: -100, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="flex flex-col items-start space-y-6"
                >
                    {/* Greeting Badge */}
                    <div className={`flex items-center gap-3 px-4 py-2 rounded-full border backdrop-blur-sm ${isLight ? 'bg-white/50 border-slate-200 text-slate-600' : 'bg-white/5 border-white/10 text-white/60'}`}>
                        <div className={`w-2 h-2 rounded-full animate-pulse`} style={{ background: theme.color }}></div>
                        <span className="text-xs font-bold tracking-widest uppercase">{t.greeting}</span>
                    </div>

                    <div className="relative group cursor-default select-none">
                        {/* Shadow Text */}
                        <motion.h1
                            className="text-8xl md:text-[10rem] leading-none font-display font-black tracking-tighter transparent-text-stroke transition-colors duration-500 absolute top-0 left-0 blur-sm opacity-50"
                            style={{ WebkitTextStroke: `2px ${theme.color}`, color: 'transparent', zIndex: -1 }}
                        >
                            GARIA
                        </motion.h1>

                        {/* Main Text */}
                        <motion.h1
                            className={`text-8xl md:text-[10rem] leading-none font-display font-black tracking-tighter transition-all duration-500 ${isLight ? 'text-slate-900' : 'text-white'}`}
                            style={{ textShadow: isLight ? 'none' : `0 0 80px ${hexToRgba(theme.color, 0.4)}` }}
                        >
                            GARIA
                        </motion.h1>


                        <motion.div
                            className="absolute -top-6 -right-4 rotate-6 bg-current text-black font-black text-[10px] px-3 py-1 rounded-sm shadow-xl"
                            style={{ color: theme.color, backgroundColor: theme.color, color: isLight ? '#fff' : '#000' }}
                            animate={{ scale: [1, 1.1, 1] }}
                            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                        >
                            {t.pb}
                        </motion.div>
                    </div>

                    {/* --- ACTION BUTTONS --- */}
                    <div className="flex flex-wrap gap-4 pt-6">
                        {/* GITHUB */}
                        <motion.a
                            href={DEV_INFO.links.github} target="_blank"
                            whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                            className={`flex items-center gap-3 px-8 py-4 rounded-2xl font-bold transition-all shadow-xl hover:shadow-2xl group ${isLight ? 'bg-slate-900 text-white hover:bg-slate-800' : 'bg-white text-black hover:bg-gray-200'}`}
                        >
                            <Github size={20} />
                            <span>Github</span>
                            <ChevronRight size={16} className="opacity-50 group-hover:translate-x-1 transition-transform" />
                        </motion.a>

                        {/* DRIVE */}
                        <motion.a
                            href={DEV_INFO.links.drive} target="_blank"
                            whileHover={{ y: -5 }}
                            className={`px-5 py-4 flex items-center gap-2 rounded-2xl border backdrop-blur-md transition-all font-bold ${isLight ? 'bg-white/50 border-slate-200 hover:border-blue-400 hover:bg-white text-slate-700' : 'bg-white/5 border-white/10 hover:border-blue-400/50 hover:bg-white/10 text-white'}`}
                        >
                            <HardDrive size={20} className="text-blue-500" />
                            <span>Drive</span>
                        </motion.a>

                        {/* ONEDRIVE */}
                        <motion.a
                            href={DEV_INFO.links.onedrive} target="_blank"
                            whileHover={{ y: -5 }}
                            className={`px-5 py-4 flex items-center gap-2 rounded-2xl border backdrop-blur-md transition-all font-bold ${isLight ? 'bg-white/50 border-slate-200 hover:border-sky-400 hover:bg-white text-slate-700' : 'bg-white/5 border-white/10 hover:border-sky-400/50 hover:bg-white/10 text-white'}`}
                        >
                            <Cloud size={20} className="text-sky-500" />
                            <span>OneDrive</span>
                        </motion.a>

                        {/* F5 RESTART */}
                        <motion.button
                            onClick={handleSystemReboot}
                            whileHover={{ rotate: 180, scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            className={`w-14 h-14 flex items-center justify-center rounded-2xl border backdrop-blur-md transition-all shadow-lg ${isLight ? 'bg-red-50 border-red-200 hover:bg-red-100 text-red-500' : 'bg-red-500/10 border-red-500/30 hover:bg-red-500/20 text-red-500'}`}
                            title="Khởi động lại hệ thống"
                        >
                            <RefreshCw size={24} />
                        </motion.button>
                    </div>
                </motion.div>

                {/* RIGHT CONTENT: INTERACTIVE CORE */}
                <motion.div
                    style={{ rotateX, rotateY, z: 100 }}
                    className="flex items-center justify-center relative h-[500px] md:h-[700px] w-full preserve-3d cursor-pointer group"
                    onClick={handleCoreClick} // Bấm vào đây để Đổi Theme
                    title="Click to Switch Theme"
                >
                    {/* Central Core */}
                    <motion.div
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        className="relative w-40 h-40 md:w-56 md:h-56 rounded-full z-50 flex items-center justify-center transition-transform duration-300"
                    >
                        {/* Core Energy Glow */}
                        <div className="absolute inset-0 rounded-full blur-3xl opacity-50 group-hover:opacity-80 transition-opacity duration-500 animate-pulse" style={{ background: theme.color }}></div>

                        {/* Solid Sphere */}
                        <div className={`relative w-full h-full rounded-full border-2 flex items-center justify-center backdrop-blur-3xl transition-all duration-500 shadow-2xl ${isLight ? 'bg-white/40 border-white ring-4 ring-white/50' : 'bg-black/60 border-white/20 ring-4 ring-black/50'}`}>
                            {/* Icon đổi theo chế độ Sáng/Tối */}
                            {isLight ? (
                                <Sun size={80} strokeWidth={1} className="text-slate-800 transition-transform duration-[2s] group-hover:rotate-180" />
                            ) : (
                                <BrainCircuit size={80} strokeWidth={1} className="text-white transition-transform duration-[2s] group-hover:rotate-180" />
                            )}
                        </div>

                        {/* Spinning Rings */}
                        <div className="absolute inset-[-20px] rounded-full border-t-4 border-b-4 border-transparent opacity-80 animate-spin" style={{ borderColor: theme.color, animationDuration: `${3 / warpSpeed}s` }}></div>
                        <div className="absolute inset-[-40px] rounded-full border-r-2 border-l-2 border-transparent opacity-40 animate-spin-reverse" style={{ borderColor: theme.color, animationDuration: `${5 / warpSpeed}s` }}></div>
                    </motion.div>

                    {/* Orbital Rings System */}
                    {[1, 2, 3].map((i) => (
                        <motion.div
                            key={i}
                            className="absolute rounded-full border opacity-30 preserve-3d pointer-events-none"
                            style={{
                                width: `${i * 160 + 200}px`,
                                height: `${i * 160 + 200}px`,
                                borderColor: i % 2 === 0 ? theme.color : (isLight ? '#94a3b8' : '#fff'),
                                borderWidth: '1px',
                                borderStyle: 'solid'
                            }}
                            animate={{
                                rotateX: [i * 20, i * -20, i * 20],
                                rotateY: [i * 10, i * -10, i * 10],
                                rotateZ: i % 2 === 0 ? [0, 360] : [360, 0]
                            }}
                            transition={{
                                rotateZ: { duration: (40 + i * 10) / warpSpeed, repeat: Infinity, ease: "linear" },
                                default: { duration: 10, repeat: Infinity, ease: "easeInOut" }
                            }}
                        >
                            {/* Decorative Nodes */}
                            <div className="absolute top-1/2 -right-1.5 w-3 h-3 rounded-full bg-current shadow-[0_0_15px_currentColor]"></div>
                        </motion.div>
                    ))}

                </motion.div>
            </div>

            {/* Background Decor */}
            <div className="absolute bottom-[-20%] left-[-10%] w-[60%] h-[60%] rounded-full blur-[150px] opacity-10 pointer-events-none" style={{ background: theme.color }}></div>
        </div>
    );
};

export default HomeView;