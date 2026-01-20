import React, { useState } from 'react';
import { Phone, Mail, Facebook, Instagram, Linkedin, Github, Upload, Volume2, VolumeX, Disc, Bell, BellOff, Sun, Moon, Copy, Mic, MicOff } from 'lucide-react';
import { TRANSLATIONS, DEV_INFO, THEMES, ALIEN_AVATAR } from '../constants';
import { removeAccents, getZodiacSign } from '../utils/helpers';
import { ImageCropper } from './Visuals';

// --- HELPER: Màu sắc ---
const hexToRgba = (hex, alpha) => {
    let r = 0, g = 0, b = 0;
    if (!hex) return `rgba(255,255,255,${alpha})`;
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

// --- COMPONENT: Nút bấm cài đặt ---
const ToggleCard = ({ label, active, icon, onClick, theme, isLight }) => (
    <button
        onClick={onClick}
        className={`
            p-4 rounded-xl border flex flex-col items-center gap-3 transition-all duration-300 hover:scale-[1.05] active:scale-95
            ${active
                ? (isLight ? 'bg-white border-slate-300 shadow-sm' : 'bg-white/10 border-white/20 shadow-[0_0_15px_rgba(0,0,0,0.2)]')
                : (isLight ? 'bg-slate-50 border-slate-200 opacity-60 hover:opacity-100' : 'bg-white/5 border-white/10 opacity-50 hover:opacity-100')
            }
        `}
        style={{
            borderColor: active ? theme.color : undefined,
            color: active ? theme.color : (isLight ? '#64748b' : '#94a3b8')
        }}
    >
        <div className="p-1">{icon}</div>
        <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
    </button>
);

const SettingsView = ({ user, setUser, theme, setTheme, lang, setLang, soundEnabled, setSoundEnabled, bgmEnabled, setBgmEnabled, notificationsEnabled, setNotificationsEnabled, isLight, t, playSFX, onZodiacUpdate, isLightMode, setIsLightMode, setToast, ttsEnabled, setTtsEnabled }) => {
    const [cropperOpen, setCropperOpen] = useState(false);
    const [tempImg, setTempImg] = useState(null);

    const handleNameChange = (e) => setUser({ ...user, name: e.target.value });
    const handleAvatarChange = (e) => { setUser({ ...user, avatar: e.target.value }); setToast(t.notifications + ": Avatar Updated"); };
    const handleAvatarUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => { setTempImg(reader.result); setCropperOpen(true); };
            reader.readAsDataURL(file);
        }
    };
    const confirmCrop = (croppedImg) => { setUser({ ...user, avatar: croppedImg }); setCropperOpen(false); setToast(t.notifications + ": Avatar Updated"); };

    const handleDobChange = (e) => {
        const d = new Date(e.target.value);
        if (!isNaN(d)) {
            const z = getZodiacSign(d.getDate(), d.getMonth() + 1);
            setUser({ ...user, dob: e.target.value, zodiac: z });
            onZodiacUpdate();
            setToast(t.notifications + ": Zodiac Updated");
        }
    };

    return (
        <div className="h-full flex flex-col px-4 pt-4 pb-8 max-w-5xl mx-auto w-full min-h-0">
            {cropperOpen && <ImageCropper image={tempImg} onCrop={confirmCrop} onCancel={() => setCropperOpen(false)} t={t} />}

            <div className={`flex-1 glass-panel rounded-2xl p-8 flex flex-col gap-8 overflow-y-auto custom-scrollbar ${isLight ? 'bg-white text-slate-900' : 'text-white'}`}>

                {/* Developer Info */}
                <div className="p-6 rounded-xl border border-white/10 bg-white/5 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                    <div>
                        <h3 className="font-bold mb-2 opacity-70">{t.dev_info}</h3>
                        <div className="font-bold text-lg">{DEV_INFO.name}</div>
                        <div className="opacity-70">{lang === 'vi' ? DEV_INFO.class.vi : DEV_INFO.class.en}</div>
                        <div className="opacity-70">{lang === 'vi' ? DEV_INFO.school.vi : DEV_INFO.school.en}</div>
                    </div>
                    <div>
                        <h3 className="font-bold mb-2 opacity-70">{t.contact_info}</h3>
                        <div className="flex items-center gap-2 cursor-pointer hover:text-blue-400" onClick={() => { navigator.clipboard.writeText(DEV_INFO.cleanPhone); setToast("Copied Phone") }}>
                            <Phone size={14} /> <span>{DEV_INFO.phone}</span> <Copy size={12} className="opacity-50" />
                        </div>
                        <div className="flex items-center gap-2 mt-1 cursor-pointer hover:text-blue-400" onClick={() => { navigator.clipboard.writeText(DEV_INFO.email); setToast("Copied Email") }}>
                            <Mail size={14} /> <span>{DEV_INFO.email}</span> <Copy size={12} className="opacity-50" />
                        </div>
                        <div className="flex gap-3 mt-3">
                            <a href="https://www.facebook.com/kiennt.ethan/" target="_blank" rel="noopener noreferrer"><Facebook size={18} className="hover:text-blue-500 cursor-pointer transition-colors" /></a>
                            <a href="https://www.instagram.com/kiennt.ethan" target="_blank" rel="noopener noreferrer"><Instagram size={18} className="hover:text-pink-500 cursor-pointer transition-colors" /></a>
                            <a href="https://github.com/kiennt-ethan" target="_blank" rel="noopener noreferrer"><Github size={18} className="hover:text-gray-400 cursor-pointer transition-colors" /></a>
                            <a href="https://www.linkedin.com/in/kiennt-ethan" target="_blank" rel="noopener noreferrer"><Linkedin size={18} className="hover:text-blue-700 cursor-pointer transition-colors" /></a>
                            <span className="text-xs opacity-50 self-center cursor-default">{DEV_INFO.social}</span>
                        </div>
                    </div>
                </div>

                {/* Personal Info */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-center">
                    <div className="md:col-span-2 space-y-4">
                        <h3 className="font-bold border-b border-white/10 pb-2 mb-4">{t.personal_info}</h3>
                        <div><label className="text-xs font-bold opacity-60 block mb-1">{t.full_name}</label><input value={user.name} onChange={handleNameChange} className={`w-full p-3 rounded border bg-transparent font-bold ${isLight ? 'border-slate-300' : 'border-white/20'}`} /></div>
                        <div><label className="text-xs font-bold opacity-60 block mb-1">{t.dob}</label><input type="date" value={user.dob} onChange={handleDobChange} className={`w-full p-3 rounded border bg-transparent ${isLight ? 'border-slate-300' : 'border-white/20'}`} /></div>
                        <div><label className="text-xs font-bold opacity-60 block mb-1">{t.avatar_url}</label><input value={user.avatar} onChange={handleAvatarChange} className={`w-full p-3 rounded border bg-transparent text-xs ${isLight ? 'border-slate-300' : 'border-white/20'}`} placeholder="https://..." /></div>
                    </div>
                    <div className="flex flex-col items-center gap-4">
                        <div className="relative group cursor-pointer">
                            <div className="w-32 h-32 rounded-full border-4 border-white/10 overflow-hidden shadow-2xl">
                                <img src={user.avatar} className="w-full h-full object-cover" onError={(e) => e.target.src = ALIEN_AVATAR} />
                            </div>
                            <label className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 rounded-full transition-opacity cursor-pointer">
                                <Upload size={24} className="text-white" />
                                <input type="file" hidden onChange={handleAvatarUpload} />
                            </label>
                        </div>
                        {user.zodiac && <div className="text-center"><div className="text-4xl mb-1">{user.zodiac.icon}</div><div className="font-bold" style={{ color: theme.color }}>{user.zodiac.name}</div></div>}
                    </div>
                </div>

                {/* System Core - ĐÃ CẬP NHẬT TOGGLE CARD */}
                <div className="space-y-6 shrink-0">
                    <h3 className="font-bold border-b border-white/10 pb-2 mb-4">{t.system_core}</h3>

                    {/* Grid 5 cột cho 5 nút */}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        <ToggleCard
                            label={t.language}
                            active={true}
                            icon={<span className="text-xl leading-none">{lang === 'vi' ? '🇻🇳' : '🇬🇧'}</span>}
                            onClick={() => { setLang(lang === 'vi' ? 'en' : 'vi'); setToast(`Lang: ${lang === 'vi' ? 'English' : 'Tiếng Việt'}`); playSFX('click'); }}
                            theme={theme} isLight={isLight}
                        />
                        <ToggleCard
                            label={t.sound}
                            active={soundEnabled}
                            icon={soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
                            onClick={() => { setSoundEnabled(!soundEnabled); playSFX('click'); setToast(`SFX: ${!soundEnabled ? 'ON' : 'OFF'}`); }}
                            theme={theme} isLight={isLight}
                        />
                        <ToggleCard
                            label={t.music}
                            active={bgmEnabled}
                            icon={bgmEnabled ? <Disc size={20} className="animate-spin" /> : <Disc size={20} />}
                            onClick={() => { setBgmEnabled(!bgmEnabled); playSFX('click'); setToast(`Music: ${!bgmEnabled ? 'ON' : 'OFF'}`); }}
                            theme={theme} isLight={isLight}
                        />
                        <ToggleCard
                            label={t.notifications}
                            active={notificationsEnabled}
                            icon={notificationsEnabled ? <Bell size={20} /> : <BellOff size={20} />}
                            onClick={() => { setNotificationsEnabled(!notificationsEnabled); playSFX('click'); setToast(`Notify: ${!notificationsEnabled ? 'ON' : 'OFF'}`); }}
                            theme={theme} isLight={isLight}
                        />
                        {/* NÚT VOICE MỚI */}
                        <ToggleCard
                            label={t.voices}
                            active={ttsEnabled}
                            icon={ttsEnabled ? <Mic size={20} /> : <MicOff size={20} />}
                            onClick={() => { setTtsEnabled(!ttsEnabled); playSFX('click'); setToast(`Voice: ${!ttsEnabled ? 'ON' : 'OFF'}`); }}
                            theme={theme} isLight={isLight}
                        />
                    </div>

                    {/* Theme Selection */}
                    <div>
                        <label className="text-xs font-bold opacity-60 block mb-4">{t.theme}</label>
                        <div className={`flex items-center gap-4 mb-4 p-4 rounded-lg border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'}`}>
                            <div className="flex-1 font-bold text-sm">{t.canhbao}</div>
                            <div className="flex bg-black/20 p-1 rounded-full border border-white/10">
                                <button onClick={() => { setTheme(THEMES.sol); setIsLightMode(false); playSFX('click'); }} className={`p-2 rounded-full transition-all ${theme.id === 'sol' && !isLightMode ? 'bg-slate-700 text-white' : 'text-gray-500'}`}><Moon size={20} /></button>
                                <button onClick={() => { setTheme(THEMES.sol); setIsLightMode(true); playSFX('click'); }} className={`p-2 rounded-full transition-all ${theme.id === 'sol' && isLightMode ? 'bg-yellow-500 text-black' : 'text-gray-500'}`}><Sun size={20} /></button>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {Object.values(THEMES).filter(x => x.id !== 'sol').map(p => (
                                <button
                                    key={p.id}
                                    onClick={() => { setTheme(p); setIsLightMode(false); playSFX('click'); }}
                                    className={`h-20 rounded-xl border relative overflow-hidden group transition-transform hover:scale-105 ${theme.id === p.id ? 'border-white ring-2 ring-white/50' : 'border-white/10 opacity-60'}`}
                                    style={{ background: p.bg }}
                                >
                                    <span className="relative z-10 text-[10px] font-bold text-white uppercase tracking-widest shadow-black drop-shadow-md">
                                        {t.themes && t.themes[p.id] ? t.themes[p.id] : p.name}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsView;