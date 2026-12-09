import { useEffect, useRef } from "react";

type Sound =
    | "correct"
    | "wrong"
    | "win"
    | "lose"
    | "hint"
    | "levelup"
    | "click";

let ctx: AudioContext | null = null;
let mutedFlag = false;

function getCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!ctx) {
        const AC =
            window.AudioContext ??
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
                .webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
}

function tone(
    freq: number,
    startIn: number,
    duration: number,
    type: OscillatorType = "sine",
    volume = 0.18,
) {
    const c = getCtx();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = c.currentTime + startIn;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
}

export function playSound(sound: Sound) {
    if (mutedFlag) return;
    switch (sound) {
        case "correct":
            tone(660, 0, 0.12, "triangle");
            tone(880, 0.07, 0.14, "triangle");
            break;
        case "wrong":
            tone(220, 0, 0.2, "sawtooth", 0.12);
            tone(160, 0.08, 0.25, "sawtooth", 0.1);
            break;
        case "click":
            tone(520, 0, 0.05, "square", 0.06);
            break;
        case "hint":
            tone(980, 0, 0.1, "sine");
            tone(1320, 0.09, 0.15, "sine");
            break;
        case "win":
            [523, 659, 784, 1047].forEach((f, i) =>
                tone(f, i * 0.11, 0.22, "triangle"),
            );
            break;
        case "lose":
            [392, 330, 262, 196].forEach((f, i) =>
                tone(f, i * 0.16, 0.3, "sawtooth", 0.1),
            );
            break;
        case "levelup":
            [523, 659, 784, 1047, 1319].forEach((f, i) =>
                tone(f, i * 0.09, 0.25, "square", 0.09),
            );
            break;
    }
}

export function setMuted(m: boolean) {
    mutedFlag = m;
}

/** Трясёт элемент при смене счётчика ошибок */
export function useShakeOnChange(value: number, ms = 400) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el || value === 0) return;
        el.classList.remove("shake");
        // reflow для перезапуска анимации
        void el.offsetWidth;
        el.classList.add("shake");
        const t = setTimeout(() => el.classList.remove("shake"), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return ref;
}
