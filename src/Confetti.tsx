import { useEffect, useMemo, useState } from "react";

const COLORS = ["#a78bfa", "#34d399", "#fbbf24", "#f87171", "#60a5fa", "#f0abfc"];

type ConfettiProps = {
    /** Меняющееся значение запускает новую волну конфетти */
    burstKey: number;
    count?: number;
};

/** Простое CSS-конфетти без внешних библиотек */
const Confetti = ({ burstKey, count = 90 }: ConfettiProps) => {
    const [pieces, setPieces] = useState<
        { id: number; left: number; delay: number; dur: number; color: string; size: number }[]
    >([]);

    useEffect(() => {
        if (burstKey === 0) return;
        setPieces(
            Array.from({ length: count }, (_, i) => ({
                id: i,
                left: Math.random() * 100,
                delay: Math.random() * 0.6,
                dur: 1.6 + Math.random() * 1.8,
                color: COLORS[i % COLORS.length],
                size: 6 + Math.random() * 8,
            })),
        );
        const t = setTimeout(() => setPieces([]), 4000);
        return () => clearTimeout(t);
    }, [burstKey, count]);

    const style = useMemo(
        () => ({ display: "contents" as const }),
        [],
    );

    if (pieces.length === 0) return null;

    return (
        <div style={style}>
            {pieces.map((p) => (
                <span
                    key={`${burstKey}-${p.id}`}
                    className="confetti-piece"
                    style={{
                        left: `${p.left}vw`,
                        width: p.size,
                        height: p.size * 1.6,
                        background: p.color,
                        animationDuration: `${p.dur}s`,
                        animationDelay: `${p.delay}s`,
                    }}
                />
            ))}
        </div>
    );
};

export default Confetti;
