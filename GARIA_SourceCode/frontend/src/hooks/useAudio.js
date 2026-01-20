import { useRef, useCallback, useEffect } from 'react';

export const useAudioEngine = (soundEnabled, bgmEnabled) => {
    const ctxRef = useRef(null);
    const masterGain = useRef(null);
    const bgmGain = useRef(null);
    const bgmOscillators = useRef([]);

    const initCtx = useCallback(() => {
        if (!ctxRef.current) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            ctxRef.current = new AudioContext();
            masterGain.current = ctxRef.current.createGain();
            bgmGain.current = ctxRef.current.createGain();

            // Master volume
            masterGain.current.gain.value = 0.5;
            masterGain.current.connect(ctxRef.current.destination);

            bgmGain.current.connect(masterGain.current);
            bgmGain.current.gain.value = 0;
        }
        if (ctxRef.current.state === 'suspended') ctxRef.current.resume().catch(() => { });
    }, []);

    const playSFX = useCallback((type) => {
        if (!soundEnabled || !ctxRef.current) return;
        try {
            const osc = ctxRef.current.createOscillator();
            const gain = ctxRef.current.createGain();
            const now = ctxRef.current.currentTime;

            osc.connect(gain);
            gain.connect(masterGain.current);

            switch (type) {
                case 'hover':
                    // Nhẹ nhàng, tần số cao, ngắn
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(800, now);
                    gain.gain.setValueAtTime(0.02, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
                    osc.start(now);
                    osc.stop(now + 0.03);
                    break;

                case 'click':
                    // Đanh, gọn, giống tiếng switch cơ học
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(600, now);
                    gain.gain.setValueAtTime(0.05, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
                    osc.start(now);
                    osc.stop(now + 0.1);
                    break;

                case 'send':
                    // ✨ MỚI: Tiếng gửi tin (Vút lên cao - Data transmission)
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(400, now);
                    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.15); // Vút lên
                    gain.gain.setValueAtTime(0.05, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                    osc.start(now);
                    osc.stop(now + 0.15);
                    break;

                case 'scan':
                    // Hiệu ứng Reboot/Warp (Kéo dài, tăng tốc)
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(100, now);
                    osc.frequency.exponentialRampToValueAtTime(800, now + 0.5);
                    gain.gain.setValueAtTime(0.05, now);
                    gain.gain.linearRampToValueAtTime(0, now + 0.5);
                    osc.start(now);
                    osc.stop(now + 0.5);
                    break;

                case 'zodiac':
                    // Huyền bí, ngân vang
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(220, now);
                    osc.frequency.linearRampToValueAtTime(440, now + 2);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.linearRampToValueAtTime(0, now + 3);
                    osc.start(now);
                    osc.stop(now + 3);
                    break;

                case 'error':
                    // ⚠️ MỚI: Báo lỗi (Trầm, rè)
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(150, now);
                    osc.frequency.linearRampToValueAtTime(100, now + 0.3);
                    gain.gain.setValueAtTime(0.05, now);
                    gain.gain.linearRampToValueAtTime(0, now + 0.3);
                    osc.start(now);
                    osc.stop(now + 0.3);
                    break;

                default:
                    break;
            }
        } catch (e) { console.error("Audio Error", e); }
    }, [soundEnabled]);

    const toggleBGM = useCallback((enabled) => {
        if (!ctxRef.current) return;
        const now = ctxRef.current.currentTime;
        if (enabled) {
            if (bgmOscillators.current.length === 0) {
                // Tạo hợp âm nền (Ambient Drone) - C, E, G (C Major) nhưng tần số thấp
                const freqs = [110, 130.81, 164.81]; // A2, C3, E3 (Hợp âm Am - Huyền bí hơn)
                freqs.forEach(f => {
                    const osc = ctxRef.current.createOscillator();
                    osc.type = 'sine';
                    osc.frequency.value = f;

                    const oscGain = ctxRef.current.createGain();
                    oscGain.gain.value = 0.02; // Nhỏ thôi để không lấn át

                    osc.connect(oscGain);
                    oscGain.connect(bgmGain.current);
                    osc.start();
                    bgmOscillators.current.push(osc);
                });
            }
            // Fade in
            bgmGain.current.gain.setTargetAtTime(0.15, now, 2);
        } else {
            // Fade out
            bgmGain.current.gain.setTargetAtTime(0, now, 1);
        }
    }, []);

    return { playSFX, toggleBGM, initCtx };
};