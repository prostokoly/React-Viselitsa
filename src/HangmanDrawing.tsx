type Mood = "idle" | "happy" | "worried" | "dead";

const Face = ({ mood }: { mood: Mood }) => {
    if (mood === "dead") {
        return (
            <svg viewBox="0 0 50 50" width="34" height="34">
                <path d="M12 14 L22 24 M22 14 L12 24" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
                <path d="M28 14 L38 24 M38 14 L28 24" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
                <path d="M16 36 Q25 30 34 36" fill="none" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
            </svg>
        );
    }
    const eyeColor = mood === "happy" ? "#34d399" : "#e0e7ff";
    const mouth =
        mood === "happy" ? (
            <path d="M16 30 Q25 40 34 30" fill="none" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
        ) : mood === "worried" ? (
            <path d="M17 35 Q25 30 33 35" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
        ) : (
            <line x1="18" y1="34" x2="32" y2="34" stroke={eyeColor} strokeWidth="3" strokeLinecap="round" />
        );
    return (
        <svg viewBox="0 0 50 50" width="34" height="34">
            <circle cx="18" cy="20" r="3.2" fill={eyeColor} />
            <circle cx="32" cy="20" r="3.2" fill={eyeColor} />
            {mouth}
        </svg>
    );
};

const makePart = (key: string, cls: string, mood: Mood) => (
    <div key={key} className={`part-in ${cls}`}>
        {key === "head" ? <Face mood={mood} /> : null}
    </div>
);

type HangmanDrawingProps = {
    numberOfGuesses: number;
    maxWrong: number;
    isWinner: boolean;
    isLoser: boolean;
};

const HangmanDrawing = ({
    numberOfGuesses,
    maxWrong,
    isWinner,
    isLoser,
}: HangmanDrawingProps) => {
    const dangerRatio = maxWrong > 0 ? numberOfGuesses / maxWrong : 0;
    const mood: Mood = isLoser
        ? "dead"
        : isWinner || dangerRatio < 0.34
          ? "happy"
          : dangerRatio >= 0.67
            ? "worried"
            : "idle";

    const parts = [
        makePart("head", "hangman-head", mood),
        makePart("body", "hangman-body", mood),
        makePart("r-arm", "hangman-r-arm", mood),
        makePart("l-arm", "hangman-l-arm", mood),
        makePart("r-leg", "hangman-r-leg", mood),
        makePart("l-leg", "hangman-l-leg", mood),
    ].slice(0, Math.min(numberOfGuesses, 6));

    const sway = isWinner ? "winner-sway" : isLoser ? "loser-dangle" : "";

    return (
        <div className="hangman-wrapper">
            <style>{`
                .hangman-wrapper {
                    position: relative;
                    width: min(280px, 88vw);
                    aspect-ratio: 280 / 410;
                    margin: 0 auto;
                }

                /* Координаты человечка в % — корректно масштабируется на любом экране */
                .hangman-head { top: 12%; left: calc(50% - 9%); width: 18%; aspect-ratio: 1; border-radius: 50%; border: clamp(4px, 3.5vw, 10px) solid #cbd5e1; position: absolute; display: flex; align-items: center; justify-content: center; background: rgba(255,255,255,0.05); box-sizing: border-box; }
                .hangman-body { top: 24%; left: calc(50% - 1.8%); width: 3.6%; height: 24.5%; background: #cbd5e1; position: absolute; border-radius: 4px; }
                .hangman-r-arm { top: 29%; left: 51%; width: 34%; height: 2.5%; background: #cbd5e1; position: absolute; transform: rotate(-30deg); transform-origin: left top; border-radius: 4px; }
                .hangman-l-arm { top: 29%; right: 51%; width: 34%; height: 2.5%; background: #cbd5e1; position: absolute; transform: rotate(30deg); transform-origin: right top; border-radius: 4px; }
                .hangman-r-leg { top: 48%; left: 50.5%; width: 34%; height: 2.5%; background: #cbd5e1; position: absolute; transform: rotate(60deg); transform-origin: left top; border-radius: 4px; }
                .hangman-l-leg { top: 48%; right: 50.5%; width: 34%; height: 2.5%; background: #cbd5e1; position: absolute; transform: rotate(-60deg); transform-origin: right top; border-radius: 4px; }

                /* Появление частей с «пружинкой» */
                .part-in { animation: partDrop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1); }
                @keyframes partDrop {
                    0% { opacity: 0; }
                    100% { opacity: 1; }
                }

                /* Каркас виселицы */
                .line-rope { height: 12%; width: 3.5%; background: #94a3b8; position: absolute; top: 0; left: calc(50% - 1.75%); border-radius: 2px; }
                .line-top { height: 2.4%; width: 36%; background: linear-gradient(#94a3b8, #64748b); position: absolute; top: 0; right: 50%; border-radius: 3px; }
                .line-bar { height: 97%; width: 3.5%; background: linear-gradient(90deg, #64748b, #94a3b8, #64748b); position: absolute; top: 0; left: calc(50% - 36%); border-radius: 3px; }
                .line-base { height: 2.4%; width: 71%; background: linear-gradient(#94a3b8, #475569); position: absolute; bottom: 0; left: calc(50% - 53.5%); border-radius: 3px; }

                /* Настроение: победитель покачивается, проигравший болтается */
                .winner-sway { animation: sway 1.6s ease-in-out infinite; transform-origin: top center; }
                .loser-dangle { animation: dangle 2.4s ease-in-out infinite; transform-origin: top center; }
                @keyframes sway { 0%,100% { transform: rotate(-4deg);} 50% { transform: rotate(4deg);} }
                @keyframes dangle { 0%,100% { transform: rotate(-8deg);} 50% { transform: rotate(8deg);} }

                .glow-win { filter: drop-shadow(0 0 14px rgba(52, 211, 153, 0.7)); }
                .glow-lose { filter: drop-shadow(0 0 14px rgba(248, 113, 113, 0.7)); }
            `}</style>

            <div className="gallows-frame">
                <div className="line-rope" />
                <div className="line-top" />
                <div className="line-bar" />
                <div className="line-base" />
            </div>

            <div
                className={`${sway} ${isWinner ? "glow-win" : ""} ${isLoser ? "glow-lose" : ""}`}
                style={{ position: "absolute", inset: 0 }}
            >
                {parts}
            </div>
        </div>
    );
};

export default HangmanDrawing;
