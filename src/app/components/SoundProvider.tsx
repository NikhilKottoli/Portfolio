'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

type SoundContextType = {
    playBgm: () => void;
    stopBgm: () => void;
    playPokeball: () => void;
    playSelect: () => void;
    isBgmPlaying: boolean;
    toggleBgm: () => void;
};

const SoundContext = createContext<SoundContextType | null>(null);

const BGM_STORAGE_KEY = 'bgm-playing';
const BGM_SRC = '/audio/littleroot-town.mp3';
const BGM_VOLUME = 0.22;

function readStoredBgm(): boolean {
    try {
        // Music is opt-out: new visitors get the Little Root Town theme by default.
        return localStorage.getItem(BGM_STORAGE_KEY) !== 'false';
    } catch {
        return true;
    }
}

function persistBgm(playing: boolean): void {
    try {
        localStorage.setItem(BGM_STORAGE_KEY, String(playing));
    } catch {
        // Storage can be unavailable (privacy mode, SSR); the toggle still works.
    }
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
    const [isBgmPlaying, setIsBgmPlaying] = useState(false);
    const audioContextRef = useRef<AudioContext | null>(null);
    const bgmRef = useRef<HTMLAudioElement | null>(null);
    const playingRef = useRef(false);

    /** Sound effects still use Web Audio and are created only after user interaction. */
    const getAudioContext = useCallback((): AudioContext | null => {
        if (audioContextRef.current) return audioContextRef.current;
        if (typeof window === 'undefined') return null;

        const AudioCtor: typeof AudioContext | undefined =
            typeof AudioContext !== 'undefined'
                ? AudioContext
                : (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

        if (!AudioCtor) return null;

        try {
            audioContextRef.current = new AudioCtor();
            return audioContextRef.current;
        } catch {
            return null;
        }
    }, []);

    const resumeContext = useCallback((ctx: AudioContext) => {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
            void ctx.resume();
        }
    }, []);

    /** Lazily create the real, locally hosted background track. */
    const getBgm = useCallback((): HTMLAudioElement | null => {
        if (bgmRef.current) return bgmRef.current;
        if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;

        const audio = new Audio(BGM_SRC);
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = BGM_VOLUME;
        bgmRef.current = audio;
        return audio;
    }, []);

    const setPlaying = useCallback((playing: boolean) => {
        playingRef.current = playing;
        setIsBgmPlaying(playing);
        persistBgm(playing);
    }, []);

    const playBgm = useCallback(() => {
        setPlaying(true);

        const audio = getBgm();
        if (!audio || !audio.paused) return;

        try {
            const playback = audio.play();
            if (playback) {
                void playback.catch(() => {
                    // Browsers can reject autoplay. The interaction listeners
                    // below retry without changing the visitor's preference.
                });
            }
        } catch {
            // Older browsers may throw synchronously instead of rejecting.
        }
    }, [getBgm, setPlaying]);

    const stopBgm = useCallback(() => {
        bgmRef.current?.pause();
        setPlaying(false);
    }, [setPlaying]);

    const playPokeball = useCallback(() => {
        const ctx = getAudioContext();
        if (!ctx) return;
        resumeContext(ctx);

        // Classic Pokéball open: quick ascending arpeggio.
        const notes = [523.25, 659.25, 783.99, 1046.5];
        const now = ctx.currentTime;

        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, now + i * 0.06);
            gain.gain.setValueAtTime(0.08, now + i * 0.06);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.15);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now + i * 0.06);
            osc.stop(now + i * 0.06 + 0.2);
        });

        // Add a little "pop" at the end.
        const popOsc = ctx.createOscillator();
        const popGain = ctx.createGain();
        popOsc.type = 'sine';
        popOsc.frequency.setValueAtTime(200, now + 0.3);
        popGain.gain.setValueAtTime(0.05, now + 0.3);
        popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        popOsc.connect(popGain);
        popGain.connect(ctx.destination);
        popOsc.start(now + 0.3);
        popOsc.stop(now + 0.4);
    }, [getAudioContext, resumeContext]);

    const playSelect = useCallback(() => {
        const ctx = getAudioContext();
        if (!ctx) return;
        resumeContext(ctx);

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    }, [getAudioContext, resumeContext]);

    const toggleBgm = useCallback(() => {
        if (playingRef.current) stopBgm();
        else playBgm();
    }, [playBgm, stopBgm]);

    // Start by default, except when the visitor explicitly paused previously.
    useEffect(() => {
        const shouldPlay = readStoredBgm();
        playingRef.current = shouldPlay;
        setIsBgmPlaying(shouldPlay);

        if (shouldPlay) playBgm();

        // An audible autoplay attempt can be blocked until a user gesture.
        // Keep the preference on and retry only while the audio is paused.
        const retryAutoplay = () => {
            if (playingRef.current && bgmRef.current?.paused) playBgm();
        };

        window.addEventListener('pointerdown', retryAutoplay);
        window.addEventListener('keydown', retryAutoplay);
        window.addEventListener('touchstart', retryAutoplay);

        return () => {
            window.removeEventListener('pointerdown', retryAutoplay);
            window.removeEventListener('keydown', retryAutoplay);
            window.removeEventListener('touchstart', retryAutoplay);
        };
    }, [playBgm]);

    // Tear down every audio resource on unmount.
    useEffect(() => {
        return () => {
            bgmRef.current?.pause();
            bgmRef.current = null;

            const ctx = audioContextRef.current;
            if (ctx) {
                try {
                    void ctx.close();
                } catch {
                    // Context may already be closed.
                }
                audioContextRef.current = null;
            }
        };
    }, []);

    return (
        <SoundContext.Provider value={{ playBgm, stopBgm, playPokeball, playSelect, isBgmPlaying, toggleBgm }}>
            {children}
        </SoundContext.Provider>
    );
}

export function useSound() {
    const context = useContext(SoundContext);
    if (!context) {
        throw new Error('useSound must be used within a SoundProvider');
    }
    return context;
}
