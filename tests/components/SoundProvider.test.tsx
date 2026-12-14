import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SoundProvider, useSound } from '../../src/app/components/SoundProvider';

function makeAudioContextStub() {
    const oscillators: any[] = [];
    const makeParam = () => ({
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
    });
    const ctx: any = {
        currentTime: 0,
        state: 'suspended',
        destination: {},
        close: vi.fn(() => Promise.resolve()),
        resume: vi.fn(() => {
            ctx.state = 'running';
            return Promise.resolve();
        }),
        createGain: vi.fn(() => ({
            gain: makeParam(),
            connect: vi.fn(),
            disconnect: vi.fn(),
        })),
        createOscillator: vi.fn(() => {
            const osc: any = {
                type: 'square',
                frequency: makeParam(),
                connect: vi.fn(),
                disconnect: vi.fn(),
                start: vi.fn(),
                stop: vi.fn(),
            };
            oscillators.push(osc);
            return osc;
        }),
    };
    const FakeAudioContext = vi.fn(function () {
        return ctx;
    }) as unknown as typeof AudioContext;
    return { FakeAudioContext, ctx };
}

function makeAudioStub() {
    const audio: any = {
        src: '',
        loop: false,
        preload: '',
        volume: 1,
        paused: true,
        play: vi.fn(() => {
            audio.paused = false;
            return Promise.resolve();
        }),
        pause: vi.fn(() => {
            audio.paused = true;
        }),
    };
    const FakeAudio = vi.fn(function (src: string) {
        audio.src = src;
        return audio;
    }) as unknown as typeof Audio;
    return { FakeAudio, audio };
}

function Consumer() {
    const { isBgmPlaying, toggleBgm, playPokeball, playSelect } = useSound();
    return (
        <div>
            <span data-testid="status">{isBgmPlaying ? 'on' : 'off'}</span>
            <button type="button" onClick={toggleBgm}>toggle music</button>
            <button type="button" onClick={playPokeball}>play pokeball</button>
            <button type="button" onClick={playSelect}>play select</button>
        </div>
    );
}

function renderConsumer() {
    return render(<SoundProvider><Consumer /></SoundProvider>);
}

describe('SoundProvider', () => {
    let audio: any;
    let FakeAudio: typeof Audio;

    beforeEach(() => {
        localStorage.clear();
        const stub = makeAudioStub();
        audio = stub.audio;
        FakeAudio = stub.FakeAudio;
        vi.stubGlobal('Audio', FakeAudio);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        localStorage.clear();
    });

    it('plays the Little Root Town theme by default', () => {
        renderConsumer();

        expect(screen.getByTestId('status')).toHaveTextContent('on');
        expect(FakeAudio).toHaveBeenCalledWith('/audio/littleroot-town.mp3');
        expect(audio.loop).toBe(true);
        expect(audio.preload).toBe('auto');
        expect(audio.volume).toBe(0.22);
        expect(audio.play).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem('bgm-playing')).toBe('true');
    });

    it('respects a previously paused preference', () => {
        localStorage.setItem('bgm-playing', 'false');
        renderConsumer();

        expect(screen.getByTestId('status')).toHaveTextContent('off');
        expect(FakeAudio).not.toHaveBeenCalled();
    });

    it('pauses and resumes the real track while persisting the choice', () => {
        renderConsumer();
        const toggle = screen.getByRole('button', { name: /toggle music/i });

        fireEvent.click(toggle);
        expect(screen.getByTestId('status')).toHaveTextContent('off');
        expect(audio.pause).toHaveBeenCalled();
        expect(localStorage.getItem('bgm-playing')).toBe('false');

        fireEvent.click(toggle);
        expect(screen.getByTestId('status')).toHaveTextContent('on');
        expect(audio.play).toHaveBeenCalledTimes(2);
        expect(localStorage.getItem('bgm-playing')).toBe('true');
    });

    it('retries autoplay on the first interaction when the browser blocks it', () => {
        audio.play.mockImplementationOnce(() => Promise.reject(new Error('Autoplay blocked')));
        renderConsumer();
        expect(audio.play).toHaveBeenCalledTimes(1);

        fireEvent.pointerDown(window);
        expect(audio.play).toHaveBeenCalledTimes(2);
    });

    it('keeps the toggle usable when audio is unavailable', () => {
        vi.stubGlobal('Audio', undefined);
        renderConsumer();
        const toggle = screen.getByRole('button', { name: /toggle music/i });

        expect(screen.getByTestId('status')).toHaveTextContent('on');
        fireEvent.click(toggle);
        expect(screen.getByTestId('status')).toHaveTextContent('off');
        fireEvent.click(toggle);
        expect(screen.getByTestId('status')).toHaveTextContent('on');
    });

    it('keeps the Pokeball and select effects independent from the theme', () => {
        const { FakeAudioContext, ctx } = makeAudioContextStub();
        vi.stubGlobal('AudioContext', FakeAudioContext);
        renderConsumer();

        fireEvent.click(screen.getByRole('button', { name: /play pokeball/i }));
        fireEvent.click(screen.getByRole('button', { name: /play select/i }));

        expect(ctx.createOscillator).toHaveBeenCalledTimes(6);
        expect(FakeAudioContext).toHaveBeenCalledTimes(1);
        expect(audio.play).toHaveBeenCalledTimes(1);
    });

    it('pauses the theme on unmount', () => {
        const { unmount } = renderConsumer();
        unmount();
        expect(audio.pause).toHaveBeenCalled();
    });
});
