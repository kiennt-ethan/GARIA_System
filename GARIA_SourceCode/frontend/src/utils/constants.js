import { Globe, Flame, Snowflake, Zap, Calculator } from 'lucide-react';
import confetti from 'canvas-confetti';

export const API_URL = 'http://localhost:8000/api';

export const SoundSys = {
    play: (type) => {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain); gain.connect(ctx.destination);
            const t = ctx.currentTime;

            if (type === 'hover') {
                osc.frequency.setValueAtTime(200, t); gain.gain.setValueAtTime(0.01, t);
                gain.gain.linearRampToValueAtTime(0, t + 0.05); osc.start(t); osc.stop(t + 0.05);
            } else if (type === 'click') {
                osc.type = 'triangle'; osc.frequency.setValueAtTime(300, t);
                gain.gain.setValueAtTime(0.05, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
                osc.start(t); osc.stop(t + 0.1);
            } else if (type === 'warp') {
                osc.type = 'sawtooth'; osc.frequency.linearRampToValueAtTime(800, t + 1);
                gain.gain.setValueAtTime(0.05, t); gain.gain.linearRampToValueAtTime(0, t + 1.5);
                osc.start(t); osc.stop(t + 1.5);
            }
        } catch (e) { }
    }
};

export const THEMES = {
    earth: {
        id: 'earth', name: 'TERRA',
        color: '#4ade80', secondary: '#3b82f6',
        bgGradient: 'radial-gradient(circle at 50% 120%, #1d4ed8 0%, #020617 60%, #000000 100%)',
        stars: 'white', icon: Globe, font: 'font-sans',
        bgClass: 'bg-[#020617]', textMain: 'text-emerald-100', textDim: 'text-emerald-500/50',
        accent: 'bg-emerald-600 text-white shadow-[0_0_20px_#059669]',
        border: 'border-emerald-500/30', glass: 'bg-black/60 backdrop-blur-xl border-emerald-500/20',
        effect: () => confetti({ particleCount: 50, colors: ['#4ade80', '#3b82f6'] })
    },
    mars: {
        id: 'mars', name: 'MARS',
        color: '#ef4444', secondary: '#f97316',
        bgGradient: 'radial-gradient(circle at 50% 120%, #b91c1c 0%, #450a0a 60%, #000000 100%)',
        stars: '#fed7aa', icon: Flame, font: 'font-rajdhani',
        bgClass: 'bg-[#1a0500]', textMain: 'text-red-100', textDim: 'text-red-500/50',
        accent: 'bg-red-600 text-white shadow-[0_0_20px_#dc2626]',
        border: 'border-red-500/30', glass: 'bg-black/60 backdrop-blur-xl border-red-500/20',
        effect: () => confetti({ particleCount: 60, colors: ['#ef4444', '#f97316'] })
    },
    neptune: {
        id: 'neptune', name: 'NEPTUNE',
        color: '#a855f7', secondary: '#22d3ee',
        bgGradient: 'radial-gradient(circle at 50% 120%, #7c3aed 0%, #020617 60%, #000000 100%)',
        stars: '#e9d5ff', icon: Snowflake, font: 'font-orbit',
        bgClass: 'bg-[#020410]', textMain: 'text-cyan-100', textDim: 'text-cyan-500/50',
        accent: 'bg-cyan-600 text-white shadow-[0_0_20px_#0891b2]',
        border: 'border-cyan-500/30', glass: 'bg-black/60 backdrop-blur-xl border-cyan-500/20',
        effect: () => confetti({ particleCount: 80, colors: ['#06b6d4', '#ffffff'] })
    },
    sun: {
        id: 'sun', name: 'HELIOS',
        color: '#fbbf24', secondary: '#dc2626',
        bgGradient: 'radial-gradient(circle at 50% 120%, #f59e0b 0%, #7f1d1d 50%, #000000 100%)',
        stars: '#fef3c7', icon: Zap, font: 'font-rajdhani',
        bgClass: 'bg-[#1a0500]', textMain: 'text-yellow-100', textDim: 'text-yellow-500/50',
        accent: 'bg-yellow-600 text-white shadow-[0_0_20px_#ca8a04]',
        border: 'border-yellow-500/30', glass: 'bg-black/60 backdrop-blur-xl border-yellow-500/20',
        effect: () => confetti({ particleCount: 50, colors: ['#fbbf24', '#dc2626'] })
    },
    math: {
        id: 'math', name: 'ACADEMIC',
        color: '#ffffff', secondary: '#94a3b8',
        bgGradient: 'none', stars: 'none', icon: Calculator, font: 'font-serif',
        bgClass: 'bg-slate-50', textMain: 'text-slate-800', textDim: 'text-slate-400',
        accent: 'bg-slate-900 text-white shadow-xl',
        border: 'border-slate-300', glass: 'bg-white/90 backdrop-blur-xl border-slate-200',
        effect: () => confetti({ particleCount: 30, shapes: ['square'], colors: ['#000', '#555'] })
    }
};
