import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Info, CheckCircle, Terminal } from 'lucide-react';
import { CONSTELLATIONS } from '../constants';

// --- GLOBAL STYLES (Đã thêm Noise & Scanlines) ---
export const GlobalStyles = () => (
    <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Rajdhani:wght@300;500;700&family=Inter:wght@300;400;600;700&family=JetBrains+Mono:wght@400&display=swap&subset=vietnamese');
    :root { --font-display: 'Orbitron', sans-serif; --font-tech: 'Rajdhani', sans-serif; --font-body: 'Inter', sans-serif; --font-code: 'JetBrains Mono', monospace; }
    
    body { margin: 0; overflow: hidden; background: #000; color: #e2e8f0; font-family: var(--font-body); }
    
    /* Hiệu ứng nhiễu hạt (Noise) nền */
    body::before {
        content: ""; position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.05'/%3E%3C/svg%3E");
        opacity: 0.05; pointer-events: none; z-index: 9998;
    }

    /* Glass Panels */
    .glass-panel { background: rgba(10, 12, 16, 0.7); backdrop-filter: blur(24px); border: 1px solid rgba(255, 255, 255, 0.08); box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.6); }
    .theme-light .glass-panel { background: rgba(255, 255, 255, 0.85); border: 1px solid rgba(0, 0, 0, 0.1); color: #0f172a; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
    
    /* Utilities */
    .neon-text { text-shadow: 0 0 15px currentColor; }
    .preserve-3d { transform-style: preserve-3d; }
    .animate-spin-slow { animation: spin 60s linear infinite; }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    
    /* Scrollbar ẩn nhưng vẫn cuộn được */
    ::-webkit-scrollbar { width: 4px; height: 4px; }
    ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 2px; }
    .theme-light ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.2); }
  `}</style>
);

// --- STAR FIELD (Giữ nguyên vì đã tốt) ---
export const StarField = ({ theme, isLight, zodiacFocus, user, mouseEffect }) => {
    const canvasRef = useRef(null);
    useEffect(() => {
        if (isLight) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let width, height, stars = [];
        let mouse = { x: -1000, y: -1000 };

        const getPoints = () => {
            if (!zodiacFocus || !user.zodiac) return [];
            const base = CONSTELLATIONS[user.zodiac.name] || CONSTELLATIONS.Scorpio;
            const scale = Math.min(width, height) * 0.4;
            const offsetX = width / 2 - (50 / 100 * scale);
            const offsetY = height / 2 - (50 / 100 * scale);
            return base.map(p => ({ x: (p.x / 100) * scale + offsetX, y: (p.y / 100) * scale + offsetY, fixed: true }));
        };

        const init = () => {
            width = canvas.width = window.innerWidth; height = canvas.height = window.innerHeight;
            const targetPoints = getPoints();
            stars = Array.from({ length: 150 }, (_, i) => {
                const isTarget = i < targetPoints.length;
                const target = isTarget ? targetPoints[i] : null;
                return {
                    x: Math.random() * width, y: Math.random() * height,
                    size: Math.random() * 1.5, speed: Math.random() * 0.05 + 0.01, alpha: Math.random(),
                    fixed: isTarget, targetX: target?.x, targetY: target?.y,
                    currentX: Math.random() * width, currentY: Math.random() * height
                };
            });
        };

        const draw = () => {
            ctx.clearRect(0, 0, width, height);
            if (zodiacFocus && stars.length > 0) {
                ctx.beginPath(); ctx.strokeStyle = theme.color; ctx.lineWidth = 2; ctx.globalAlpha = 0.5;
                const fixedStars = stars.filter(s => s.fixed);
                for (let i = 0; i < fixedStars.length - 1; i++) { ctx.moveTo(fixedStars[i].currentX, fixedStars[i].currentY); ctx.lineTo(fixedStars[i + 1].currentX, fixedStars[i + 1].currentY); }
                ctx.stroke();
            }
            stars.forEach(star => {
                if (mouseEffect && !star.fixed) {
                    const dx = mouse.x - star.currentX; const dy = mouse.y - star.currentY;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 200) { star.currentX += dx * 0.02; star.currentY += dy * 0.02; }
                }
                if (star.fixed && zodiacFocus) {
                    star.currentX += (star.targetX - star.currentX) * 0.05; star.currentY += (star.targetY - star.currentY) * 0.05; star.alpha = 1; star.size = 3;
                } else {
                    star.currentX = star.x; star.currentY = star.y; star.y -= star.speed;
                    if (star.y < 0) { star.y = height; star.x = Math.random() * width; }
                    star.alpha = 0.5 + Math.sin(Date.now() * 0.002 + star.x) * 0.4;
                }
                ctx.fillStyle = star.fixed && zodiacFocus ? theme.color : 'white'; ctx.globalAlpha = star.alpha;
                ctx.beginPath(); ctx.arc(star.currentX, star.currentY, star.size, 0, Math.PI * 2); ctx.fill();
                if (star.fixed && zodiacFocus) { ctx.shadowBlur = 15; ctx.shadowColor = theme.color; ctx.fill(); ctx.shadowBlur = 0; }
            });
            requestAnimationFrame(draw);
        };
        init(); draw();
        const hMove = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
        const hResize = () => init();
        window.addEventListener('mousemove', hMove); window.addEventListener('resize', hResize);
        return () => { window.removeEventListener('mousemove', hMove); window.removeEventListener('resize', hResize); };
    }, [theme, isLight, zodiacFocus, user, mouseEffect]);
    if (isLight) return <div className="fixed inset-0 bg-[#f8fafc] -z-50" />;
    return <div className="fixed inset-0 -z-50 overflow-hidden" style={{ background: theme.bg }}><canvas ref={canvasRef} className="absolute inset-0 opacity-100" /></div>;
};

// --- SPIDER WEB (Giữ nguyên) ---
export const SpiderWeb = ({ theme, isLight }) => {
    const canvasRef = useRef(null);
    useEffect(() => {
        if (isLight) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let width, height, particles = [];
        let mouse = { x: -1000, y: -1000 };

        const init = () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            const particleCount = Math.min(100, Math.floor((width * height) / 12000));
            particles = Array.from({ length: particleCount }, () => ({
                x: Math.random() * width, y: Math.random() * height,
                vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5, size: Math.random() * 1.5 + 0.5
            }));
        };

        const draw = () => {
            ctx.clearRect(0, 0, width, height);
            particles.forEach((p, i) => {
                p.x += p.vx; p.y += p.vy;
                if (p.x < 0 || p.x > width) p.vx *= -1; if (p.y < 0 || p.y > height) p.vy *= -1;
                const dxMouse = mouse.x - p.x; const dyMouse = mouse.y - p.y;
                const distMouse = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse);
                if (distMouse < 200) {
                    ctx.beginPath(); ctx.strokeStyle = theme.color; ctx.globalAlpha = (1 - distMouse / 200) * 0.8; ctx.lineWidth = 0.8;
                    ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
                    p.x += dxMouse * 0.02; p.y += dyMouse * 0.02;
                }
                for (let j = i + 1; j < particles.length; j++) {
                    const p2 = particles[j];
                    const dx = p.x - p2.x; const dy = p.y - p2.y; const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 100) {
                        ctx.beginPath(); ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'; ctx.globalAlpha = (1 - dist / 100) * 0.3; ctx.lineWidth = 0.5;
                        ctx.moveTo(p.x, p.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
                    }
                }
                ctx.fillStyle = 'white'; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
            });
            requestAnimationFrame(draw);
        };
        init(); draw();
        const handleResize = () => init();
        const handleMouseMove = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
        window.addEventListener('resize', handleResize); window.addEventListener('mousemove', handleMouseMove);
        return () => { window.removeEventListener('resize', handleResize); window.removeEventListener('mousemove', handleMouseMove); };
    }, [theme, isLight]);
    if (isLight) return null;
    return <canvas ref={canvasRef} className="fixed inset-0 -z-40 pointer-events-none" />;
};

// --- ZODIAC REVEAL (Nâng cấp nhẹ) ---
export const ZodiacReveal = ({ user, theme, onComplete }) => {
    // ... logic vẽ canvas giữ nguyên ...
    const canvasRef = useRef(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width = 400; const height = canvas.height = 400;
        const points = user.zodiac.points || [];
        let progress = 0;
        const draw = () => {
            ctx.clearRect(0, 0, width, height);
            points.forEach((p) => {
                const x = (p.x / 100) * width; const y = (p.y / 100) * height;
                ctx.beginPath(); ctx.fillStyle = theme.color; ctx.shadowBlur = 15; ctx.shadowColor = theme.color;
                ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
            });
            if (points.length > 1) {
                ctx.beginPath(); ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.lineCap = 'round';
                const totalLines = points.length - 1;
                const currentLineIndex = Math.floor(progress);
                const lineProgress = progress - currentLineIndex;
                for (let i = 0; i < currentLineIndex; i++) {
                    const start = points[i]; const end = points[i + 1];
                    ctx.moveTo((start.x / 100) * width, (start.y / 100) * height);
                    ctx.lineTo((end.x / 100) * width, (end.y / 100) * height);
                }
                if (currentLineIndex < totalLines) {
                    const start = points[currentLineIndex]; const end = points[currentLineIndex + 1];
                    const curX = (start.x / 100) * width + ((end.x - start.x) / 100) * width * lineProgress;
                    const curY = (start.y / 100) * height + ((end.y - start.y) / 100) * height * lineProgress;
                    ctx.moveTo((start.x / 100) * width, (start.y / 100) * height); ctx.lineTo(curX, curY);
                }
                ctx.stroke();
            }
            if (progress < points.length - 1) { progress += 0.05; requestAnimationFrame(draw); }
        };
        draw();
        const t = setTimeout(onComplete, 4000);
        return () => clearTimeout(t);
    }, [user, theme]);

    return (
        <div className="fixed inset-0 z-[9999] bg-black/95 flex flex-col items-center justify-center backdrop-blur-xl">
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="relative flex flex-col items-center">
                <canvas ref={canvasRef} width={400} height={400} className="mb-4 drop-shadow-[0_0_50px_rgba(255,255,255,0.2)]" />
                <div className="text-center">
                    <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 2 }}>
                        <h1 className="text-7xl font-display font-black text-white tracking-widest neon-text" style={{ color: theme.color }}>
                            {user.zodiac.name.toUpperCase()}
                        </h1>
                        <p className="text-2xl font-tech text-white/80 uppercase tracking-[0.5em] mt-2">{user.zodiac.vi}</p>
                    </motion.div>
                    <motion.div initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ delay: 2.5, duration: 1 }} className="h-px bg-gradient-to-r from-transparent via-current to-transparent my-6" style={{ color: theme.color }} />
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3 }} className="text-xl italic font-serif text-white/90">
                        "{user.zodiac.quote}"
                    </motion.p>
                </div>
            </motion.div>
        </div>
    );
};

export const ImageCropper = ({ image, onCrop, onCancel, t }) => {
    const handleCrop = () => onCrop(image);
    return (
        <div className="fixed inset-0 z-[10000] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-8">
            <div className="w-80 h-80 bg-black/50 border border-white/20 relative overflow-hidden rounded-xl mb-6 flex items-center justify-center shadow-2xl">
                <img src={image} className="max-w-full max-h-full object-cover" alt="Crop" />
                <div className="absolute inset-0 border-2 border-white/80 rounded-full pointer-events-none" style={{ boxShadow: '0 0 0 9999px rgba(0,0,0,0.7)' }}></div>
            </div>
            <div className="flex gap-4">
                <button onClick={onCancel} className="px-6 py-2 rounded-lg border border-white/20 text-white hover:bg-white/10 transition-colors font-bold uppercase tracking-wider text-xs">Cancel</button>
                <button onClick={handleCrop} className="px-6 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition-colors font-bold uppercase tracking-wider text-xs shadow-[0_0_15px_rgba(37,99,235,0.5)]">{t.confirm_crop}</button>
            </div>
        </div>
    );
};

// --- BOOT SCREEN (NÂNG CẤP MẠNH MẼ) ---
export const BootScreen = ({ onComplete }) => {
    const [progress, setProgress] = useState(0);
    const [logs, setLogs] = useState([]);

    useEffect(() => {
        // Giả lập log chạy
        const logLines = ["INITIALIZING CORE...", "LOADING KERNEL...", "CHECKING NEURAL NET...", "MOUNTING DRIVES...", "ESTABLISHING CONNECTION...", "SYSTEM READY"];
        let step = 0;
        const interval = setInterval(() => {
            if (step < logLines.length) {
                setLogs(prev => [...prev, logLines[step]]);
                step++;
            }
        }, 300);

        // Giả lập thanh loading
        const timer = setInterval(() => {
            setProgress(old => {
                if (old >= 100) {
                    clearInterval(timer);
                    clearInterval(interval);
                    setTimeout(onComplete, 500);
                    return 100;
                }
                return old + 2; // Tốc độ load
            });
        }, 40); // 40ms * 50 steps = 2s

        return () => { clearInterval(timer); clearInterval(interval); };
    }, []);

    return (
        <div className="fixed inset-0 bg-black z-[9999] flex flex-col items-center justify-center text-white font-mono">
            {/* Logo Spinner */}
            <div className="relative mb-10">
                <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }} className="w-24 h-24 border-t-4 border-l-4 border-blue-500 rounded-full absolute inset-0" />
                <motion.div animate={{ rotate: -360 }} transition={{ duration: 3, repeat: Infinity, ease: "linear" }} className="w-24 h-24 border-b-4 border-r-4 border-purple-500 rounded-full absolute inset-0 opacity-70" />
                <div className="w-24 h-24 flex items-center justify-center font-black tracking-tighter text-xl">GARIA</div>
            </div>

            <h1 className="text-5xl font-black tracking-[0.3em] mb-2 animate-pulse">SYSTEM BOOT</h1>

            {/* Progress Bar */}
            <div className="w-64 h-2 bg-gray-800 rounded-full overflow-hidden mb-6 border border-gray-700">
                <motion.div
                    className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                    style={{ width: `${progress}%` }}
                />
            </div>

            {/* Terminal Logs */}
            <div className="h-24 flex flex-col items-center justify-end text-xs text-green-400 opacity-80 space-y-1">
                {logs.slice(-4).map((log, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                        <span className="mr-2">➜</span>{log}
                    </motion.div>
                ))}
            </div>
        </div>
    );
};

// --- TOAST (GLASSMORPHISM) ---
export const Toast = ({ message, onClose }) => (
    <AnimatePresence>
        <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 50, transition: { duration: 0.2 } }}
            className="fixed top-24 right-6 z-[100] pl-4 pr-6 py-4 rounded-xl border border-white/10 bg-black/60 backdrop-blur-xl shadow-2xl flex items-center gap-3 cursor-pointer"
            onClick={onClose}
        >
            <div className="w-1 h-8 bg-blue-500 rounded-full"></div>
            <CheckCircle size={20} className="text-blue-400" />
            <span className="font-medium text-sm text-white tracking-wide">{message}</span>
        </motion.div>
    </AnimatePresence>
);

// --- WARP TRANSITION (HYPER SPEED) ---
export const WarpTransition = ({ isActive, color }) => (
    <AnimatePresence>
        {isActive && (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="fixed inset-0 z-[10000] bg-black flex items-center justify-center pointer-events-none overflow-hidden"
            >
                {/* Hyper Speed Lines */}
                <div className="absolute inset-0 flex items-center justify-center">
                    {[...Array(40)].map((_, i) => (
                        <motion.div
                            key={i}
                            initial={{ scale: 0, opacity: 0, rotate: Math.random() * 360 }}
                            animate={{ scale: [0, 5], opacity: [0, 1, 0] }}
                            transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.02, ease: "easeIn" }}
                            className="absolute w-[50vw] h-[2px] origin-left bg-gradient-to-r from-transparent to-white rounded-full"
                            style={{
                                left: '50%', top: '50%',
                                boxShadow: `0 0 10px ${color}`
                            }}
                        />
                    ))}
                </div>

                {/* Central Flash */}
                <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: [0, 30] }}
                    transition={{ duration: 0.8, ease: "circIn" }}
                    className="w-20 h-20 bg-white rounded-full blur-2xl relative z-10"
                    style={{ backgroundColor: color }}
                />

                <h2 className="absolute bottom-20 z-20 text-3xl font-black font-display tracking-[0.5em] text-white animate-pulse drop-shadow-[0_0_20px_white]">
                    WARP DRIVE ACTIVE
                </h2>
            </motion.div>
        )}
    </AnimatePresence>
);