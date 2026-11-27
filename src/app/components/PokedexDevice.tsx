'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { pokedexEntries, type PokedexEntry } from '../data/pokedex';

/**
 * Pokédex Device — Design A Implementation
 * Interactive two-pane Pokédex with LCD entry list and detail view,
 * retro Game Boy aesthetics, keyboard navigation, and sound effects.
 */
export const PokedexDevice = () => {
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
    const entryListRef = useRef<HTMLUListElement>(null);
    const selectedEntryRef = useRef<HTMLLIElement>(null);

    // Initialize audio context on first user interaction
    const initAudio = useCallback(() => {
        if (!audioContext) {
            const AudioCtor = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (AudioCtor) {
                const ctx = new AudioCtor();
                setAudioContext(ctx);
            }
        }
    }, [audioContext]);

    // Play "cry" sound for entry
    const playCry = useCallback((number: number) => {
        if (!audioContext) return;
        if (audioContext.state === 'suspended') audioContext.resume();

        const now = audioContext.currentTime;
        const base = 250 + (number * 47 % 390);

        [
            [base, 0, 0.12],
            [base * 1.5, 0.1, 0.17],
            [base * 0.72, 0.24, 0.2],
        ].forEach(([frequency, delay, duration], index) => {
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.type = index === 1 ? 'triangle' : 'square';
            osc.frequency.setValueAtTime(frequency, now + delay);
            osc.frequency.exponentialRampToValueAtTime(frequency * (index === 2 ? 1.6 : 0.72), now + delay + duration);
            gain.gain.setValueAtTime(0.0001, now + delay);
            gain.gain.exponentialRampToValueAtTime(0.08, now + delay + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
            osc.connect(gain);
            gain.connect(audioContext.destination);
            osc.start(now + delay);
            osc.stop(now + delay + duration + 0.02);
        });
    }, [audioContext]);

    // Open entry by index
    const openEntry = useCallback((index: number, sound = true) => {
        const clampedIndex = Math.max(0, Math.min(index, pokedexEntries.length - 1));
        setSelectedIndex(clampedIndex);
        if (sound) playCry(clampedIndex + 1);

        // Scroll selected entry into view
        requestAnimationFrame(() => {
            if (selectedEntryRef.current) {
                selectedEntryRef.current.scrollIntoView({ block: 'nearest' });
            }
        });
    }, [playCry]);

    // Keyboard navigation
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            // Only handle keys when Pokédex is focused or hovered
            const device = document.querySelector('.pokedex-device');
            if (!device) return;

            switch (event.key) {
                case 'ArrowUp':
                case 'ArrowLeft':
                    event.preventDefault();
                    openEntry(selectedIndex - 1);
                    break;
                case 'ArrowDown':
                case 'ArrowRight':
                    event.preventDefault();
                    openEntry(selectedIndex + 1);
                    break;
                case 'Home':
                    event.preventDefault();
                    openEntry(0);
                    break;
                case 'End':
                    event.preventDefault();
                    openEntry(pokedexEntries.length - 1);
                    break;
                case 'Enter':
                case ' ':
                    // Allow click handlers to handle Enter/Space on buttons
                    break;
                default:
                    return;
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [selectedIndex, openEntry]);

    // Initialize audio on first interaction
    useEffect(() => {
        const initOnInteraction = () => {
            initAudio();
            document.removeEventListener('click', initOnInteraction);
            document.removeEventListener('keydown', initOnInteraction);
        };
        document.addEventListener('click', initOnInteraction);
        document.addEventListener('keydown', initOnInteraction);
        return () => {
            document.removeEventListener('click', initOnInteraction);
            document.removeEventListener('keydown', initOnInteraction);
        };
    }, [initAudio]);

    const selectedEntry = pokedexEntries[selectedIndex];

    return (
        <div className="pokedex-device" role="region" aria-label="Pokédex Device" tabIndex={0}>
            {/* Screws */}
            <span className="screw-bl" aria-hidden="true" />
            <span className="screw-br" aria-hidden="true" />

            {/* Header */}
            <header className="pokedex-header">
                <span className="pokedex-led" aria-hidden="true" />
                <div className="pokedex-brand">
                    <h1>POKéDEX</h1>
                    <span className="subtitle">TRAINER'S LOG · {pokedexEntries.length} ENTRIES</span>
                </div>
                <span className="pokedex-model">MODEL PX-013</span>
            </header>

            {/* Hinge */}
            <div className="pokedex-hinge" aria-hidden="true" />

            {/* Body - Two Panes */}
            <div className="pokedex-body">
                {/* LCD Pane - Entry List */}
                <section className="pokedex-lcd-pane" aria-label="Entry list">
                    <div className="pokedex-lcd">
                        <div className="pokedex-lcd-top">
                            <span>◀ ENTRIES</span>
                            <span>{pokedexEntries.length}/{pokedexEntries.length}</span>
                        </div>
                        <ul
                            className="pokedex-entry-list"
                            id="entry-list"
                            aria-label="Pokédex entries"
                            role="listbox"
                            ref={entryListRef}
                        >
                            {pokedexEntries.map((entry, index) => (
                                <li
                                    key={entry.number}
                                    ref={index === selectedIndex ? selectedEntryRef : undefined}
                                    className={`pokedex-entry-row ${index === selectedIndex ? 'active' : ''}`}
                                    role="option"
                                    aria-selected={index === selectedIndex}
                                    aria-label={`Open ${entry.name}`}
                                    tabIndex={0}
                                    onClick={() => openEntry(index)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            openEntry(index);
                                        }
                                    }}
                                >
                                    <span className="pokedex-cursor" aria-hidden="true">
                                        {index === selectedIndex ? '▶' : ''}
                                    </span>
                                    <span className="num">No.{String(index + 1).padStart(3, '0')}</span>
                                    <span className="nm">{entry.name.toUpperCase()}</span>
                                </li>
                            ))}
                        </ul>
                        <div className="pokedex-lcd-foot">
                            <span>▲/▼ SELECT</span>
                            <span>© KANTO</span>
                        </div>
                    </div>
                </section>

                {/* Detail Pane */}
                <section className="pokedex-detail-pane" aria-label="Entry detail">
                    <div className="pokedex-detail-head">
                        <span className="pokedex-detail-no" id="detail-no">
                            No.{String(selectedIndex + 1).padStart(3, '0')}
                        </span>
                        <span className="pokedex-detail-name" id="detail-name">
                            {selectedEntry.name.toUpperCase()}
                        </span>
                    </div>
                    <span className="pokedex-chip" id="detail-category">
                        ◆ {selectedEntry.category.toUpperCase()}
                    </span>

                    <div className="pokedex-detail-grid">
                        <div className="pokedex-sprite-frame">
                            {selectedEntry.logo ? (
                                <img
                                    id="logo-sprite"
                                    src={selectedEntry.logo}
                                    alt={`${selectedEntry.name} logo`}
                                    className="pixel-sprite"
                                />
                            ) : (
                                <div className="pixel-sprite" style={{ width: '100%', height: '100%', background: 'var(--sand)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--moss)', fontSize: '10px', fontFamily: 'var(--font-pixel-ui)' }}>
                                    NO SPRITE
                                </div>
                            )}
                        </div>
                        <div className="pokedex-stats">
                            <div className="pokedex-stats-title">TECH STACK</div>
                            <div className="pokedex-tech-list" id="tech-list">
                                {selectedEntry.tech.map((tech, i) => (
                                    <span key={i} className="pokedex-tech-item">
                                        {tech}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="pokedex-overview">
                        <span className="ov-label">OVERVIEW</span>
                        <span id="detail-overview">{selectedEntry.description}</span>
                    </div>

                    <div className="pokedex-actions">
                        {selectedEntry.repoUrl && (
                            <a
                                className="pokedex-btn"
                                id="repo-link"
                                href={selectedEntry.repoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                VIEW REPO <span className="arw">↗</span>
                            </a>
                        )}
                        {selectedEntry.demoUrl && (
                            <a
                                className="pokedex-btn pokedex-btn-demo"
                                id="demo-link"
                                href={selectedEntry.demoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                LIVE DEMO <span className="arw">▶</span>
                            </a>
                        )}
                        <button
                            className="pokedex-btn pokedex-btn-sound"
                            id="play-cry"
                            type="button"
                            aria-label={`Play ${selectedEntry.name} cry`}
                            onClick={() => playCry(selectedIndex + 1)}
                        >
                            ♫ PLAY CRY
                        </button>
                    </div>
                </section>
            </div>

            {/* Footer */}
            <footer className="pokedex-footer">
                <div className="pokedex-pager">
                    <a className="arrow" href="#" aria-label="First page">‹</a>
                    <a className={selectedIndex < 4 ? 'on' : ''} href="#" aria-label="Page 1">1</a>
                    <a className={selectedIndex >= 4 && selectedIndex < 8 ? 'on' : ''} href="#" aria-label="Page 2">2</a>
                    <a className={selectedIndex >= 8 ? 'on' : ''} href="#" aria-label="Page 3">3</a>
                    <a className="arrow" href="#" aria-label="Last page">›</a>
                </div>
                <span className="pokedex-footer-note">NATIONAL DEX · KANTO REGION</span>
            </footer>
        </div>
    );
};

export default PokedexDevice;