import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import levelsData from "./levels.json";
import HangmanDrawing from "./HangmanDrawing";
import HangmanWord from "./HangmanWord";
import KeyBoard from "./KeyBoard";
import Confetti from "./Confetti";
import { playSound, setMuted, useShakeOnChange } from "./sound";
import "./game.css";

type Level = {
    id: number;
    name: string;
    lens: number[];
    maxWrong: number;
    unlockWins: number;
    hintCost: number;
    words: string[];
};

const LEVELS = levelsData as Level[];
const WINS_PER_LEVEL = 3;

type Stats = {
    totalScore: number;
    bestScore: number;
    gamesWon: number;
    gamesLost: number;
    streak: number;
    bestStreak: number;
    levelWins: Record<number, number>;
};

const DEFAULT_STATS: Stats = {
    totalScore: 0,
    bestScore: 0,
    gamesWon: 0,
    gamesLost: 0,
    streak: 0,
    bestStreak: 0,
    levelWins: {},
};

const load = <T,>(key: string, fallback: T): T => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
    } catch {
        return fallback;
    }
};

const save = (key: string, value: unknown) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* ignore */
    }
};

const BG_LETTERS = "абвгдеёжзийклмнопрстуфхцчшщэюя".split("");

const BackgroundLetters = () => {
    const letters = useMemo(
        () =>
            Array.from({ length: 18 }, (_, i) => ({
                id: i,
                ch: BG_LETTERS[Math.floor(Math.random() * BG_LETTERS.length)],
                left: Math.random() * 96,
                size: 24 + Math.random() * 56,
                dur: 14 + Math.random() * 22,
                delay: -Math.random() * 30,
            })),
        [],
    );
    return (
        <div className="bg-letters" aria-hidden>
            {letters.map((l) => (
                <span
                    key={l.id}
                    className="bg-letter"
                    style={{
                        left: `${l.left}%`,
                        fontSize: l.size,
                        animationDuration: `${l.dur}s`,
                        animationDelay: `${l.delay}s`,
                    }}
                >
                    {l.ch}
                </span>
            ))}
        </div>
    );
};

function App() {
    const [stats, setStats] = useState<Stats>(() =>
        load("hangman:stats", DEFAULT_STATS),
    );
    const [muted, setMutedState] = useState<boolean>(() =>
        load("hangman:muted", false),
    );
    const [levelId, setLevelId] = useState<number>(() =>
        load("hangman:level", 1),
    );

    const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];

    const pickWord = useCallback(
        (exclude?: string) => {
            const pool = level.words.filter((w) => w !== exclude);
            return pool[Math.floor(Math.random() * pool.length)] ?? level.words[0];
        },
        [level],
    );

    const [wordToGuess, setWordToGuess] = useState(() => pickWord());
    const [guessedLetters, setGuessedLetters] = useState<string[]>([]);
    const [hintPositions, setHintPositions] = useState<number[]>([]);
    const [roundScore, setRoundScore] = useState(0);
    const [combo, setCombo] = useState(0);
    const [phase, setPhase] = useState<"playing" | "won" | "lost">("playing");
    const [confettiKey, setConfettiKey] = useState(0);
    const [showLevels, setShowLevels] = useState(false);
    const [showStats, setShowStats] = useState(false);
    const [levelUpTo, setLevelUpTo] = useState<Level | null>(null);
    const roundRef = useRef({ score: 0, combo: 0 });

    useEffect(() => save("hangman:stats", stats), [stats]);
    useEffect(() => save("hangman:level", levelId), [levelId]);
    useEffect(() => setMuted(muted), [muted]);

    const inCorrectLetters = guessedLetters.filter(
        (letter) => !wordToGuess.includes(letter),
    );
    const wrongLeft = Math.max(0, level.maxWrong - inCorrectLetters.length);
    const isLoser = phase === "lost";
    const isWinner = phase === "won";
    const gameOver = phase !== "playing";

    const shakeRef = useShakeOnChange(inCorrectLetters.length);

    const unlocked = (lv: Level) =>
        lv.id === 1 || (stats.levelWins[lv.id - 1] ?? 0) >= lv.unlockWins;

    /** Все уникальные буквы слова открыты (угаданы или подсказкой) */
    const isWordComplete = (letters: string[], hints: number[]) =>
        wordToGuess
            .split("")
            .every((ch, i) => letters.includes(ch) || hints.includes(i));

    // ---------- ход игры ----------
    const addGuessedLetter = useCallback(
        (letter: string) => {
            if (gameOver) return;
            if (guessedLetters.includes(letter)) return;
            playSound("click");
            const next = [...guessedLetters, letter];
            setGuessedLetters(next);

            if (wordToGuess.includes(letter)) {
                const newCombo = roundRef.current.combo + 1;
                roundRef.current.combo = newCombo;
                const mult = Math.min(newCombo, 5);
                roundRef.current.score += 10 * level.id * mult;
                setCombo(newCombo);
                setRoundScore(roundRef.current.score);
                playSound("correct");

                // победа — через функциональный update, чтобы увидеть свежий список букв
                if (next.length === guessedLetters.length + 1) {
                    setGuessedLetters((fresh) => {
                        if (isWordComplete(fresh, hintPositions)) {
                            setTimeout(() => finishRound(true, fresh), 150);
                        }
                        return fresh;
                    });
                }
            } else {
                roundRef.current.combo = 0;
                setCombo(0);
                playSound("wrong");

                const wrongNow = next.filter((l) => !wordToGuess.includes(l)).length;
                if (wrongNow >= level.maxWrong) {
                    finishRound(false, next);
                }
            }
            // eslint-disable-next-line react-hooks/exhaustive-deps
        },
        [guessedLetters, hintPositions, wordToGuess, level, gameOver],
    );

    const finishRound = (won: boolean, _final: string[]) => {
        if (won) {
            const perfectBonus =
                inCorrectLetters.length === 0 ? 50 * level.id : 0;
            const timeBonus = wrongLeft * 5 * level.id;
            const finalScore = roundRef.current.score + perfectBonus + timeBonus;
            roundRef.current.score = finalScore;
            setRoundScore(finalScore);
            setPhase("won");
            setConfettiKey((k) => k + 1);
            playSound("win");
            setStats((prev) => {
                const winsByLevel = {
                    ...prev.levelWins,
                    [level.id]: (prev.levelWins[level.id] ?? 0) + 1,
                };
                const streak = prev.streak + 1;
                // повышение уровня при достижении порога побед
                const nextLevel = LEVELS.find(
                    (lv) => lv.id === level.id + 1 && winsByLevel[level.id] >= lv.unlockWins,
                );
                if (nextLevel) {
                    setTimeout(() => {
                        setLevelId(nextLevel.id);
                        setLevelUpTo(nextLevel);
                        playSound("levelup");
                    }, 1600);
                }
                return {
                    ...prev,
                    totalScore: prev.totalScore + finalScore,
                    bestScore: Math.max(prev.bestScore, finalScore),
                    gamesWon: prev.gamesWon + 1,
                    streak,
                    bestStreak: Math.max(prev.bestStreak, streak),
                    levelWins: winsByLevel,
                };
            });
        } else {
            setPhase("lost");
            playSound("lose");
            setStats((prev) => ({
                ...prev,
                totalScore: prev.totalScore + roundRef.current.score,
                gamesLost: prev.gamesLost + 1,
                streak: 0,
            }));
        }
    };

    const startRound = useCallback(
        (lv?: Level) => {
            const target = lv ?? level;
            const pool = target.words.filter((w) => w !== wordToGuess);
            setWordToGuess(pool[Math.floor(Math.random() * pool.length)] ?? target.words[0]);
            setGuessedLetters([]);
            setHintPositions([]);
            setRoundScore(0);
            setCombo(0);
            roundRef.current = { score: 0, combo: 0 };
            setPhase("playing");
            setLevelUpTo(null);
        },
        [level, wordToGuess],
    );

    // ---------- подсказка ----------
    const canAffordHint = stats.totalScore >= level.hintCost;
    const useHint = () => {
        if (gameOver || !canAffordHint) return;
        const hidden = wordToGuess
            .split("")
            .map((ch, i) => ({ ch, i }))
            .filter(
                ({ ch, i }) =>
                    !guessedLetters.includes(ch) && !hintPositions.includes(i),
            );
        if (hidden.length === 0) return;
        const pick = hidden[Math.floor(Math.random() * hidden.length)];
        setHintPositions((prev) => [...prev, pick.i]);
        setStats((prev) => ({ ...prev, totalScore: prev.totalScore - level.hintCost }));
        roundRef.current.score = Math.max(0, roundRef.current.score - level.hintCost);
        setRoundScore(roundRef.current.score);
        playSound("hint");

        const stillHidden = hidden.length - 1;
        if (stillHidden === 0) {
            // все уникальные буквы известны — засчитываем победу
            // (через функциональный update, чтобы увидеть свежий список подсказок)
            setHintPositions((current) => {
                setTimeout(() => finishRound(true, guessedLetters), 350);
                return current;
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    };

    // ---------- клавиатура ----------
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            if (key === "enter") {
                e.preventDefault();
                if (gameOver) startRound();
                return;
            }
            if (!/^[а-яё]$/.test(key)) return;
            e.preventDefault();
            addGuessedLetter(key);
        };
        document.addEventListener("keydown", handler);
        return () => document.removeEventListener("keydown", handler);
    }, [addGuessedLetter, gameOver, startRound]);

    const activeLetters = guessedLetters.filter((letter) =>
        wordToGuess.includes(letter),
    );

    const winsInLevel1 = stats.levelWins[1] ?? 0;
    const progressPct = Math.min(
        100,
        ((winsInLevel1 % WINS_PER_LEVEL) / WINS_PER_LEVEL) * 100,
    );
    const nextLevel = LEVELS.find((l) => l.id === level.id + 1);

    const chooseLevel = (lv: Level) => {
        if (!unlocked(lv)) return;
        setLevelId(lv.id);
        setShowLevels(false);
        const pool = lv.words;
        setWordToGuess(pool[Math.floor(Math.random() * pool.length)]);
        setGuessedLetters([]);
        setHintPositions([]);
        setRoundScore(0);
        setCombo(0);
        roundRef.current = { score: 0, combo: 0 };
        setPhase("playing");
        playSound("click");
    };

    const resetProgress = () => {
        setStats(DEFAULT_STATS);
        setLevelId(1);
        startRound(LEVELS[0]);
        setShowStats(false);
    };

    return (
        <>
            <BackgroundLetters />
            <div className="game">
                <h1 className="game-title">🪢 Виселица</h1>

                {/* HUD */}
                <div className="hud">
                    <span className="chip">
                        🏆 <b>{stats.totalScore}</b>
                        <span className="lbl">очки</span>
                    </span>
                    <span className="chip">
                        🔥{" "}
                        <b key={stats.streak} className="combo-pop">
                            {stats.streak}
                        </b>
                        <span className="lbl">серия</span>
                    </span>
                    <span className="chip">
                        ✨ <b>{roundScore}</b>
                        <span className="lbl">раунд</span>
                    </span>
                    {combo > 1 && (
                        <span className="chip">
                            ⚡ x{Math.min(combo, 5)} <span className="lbl">комбо</span>
                        </span>
                    )}
                    <span className="chip" ref={shakeRef}>
                        ❤️{" "}
                        <span className="lives">
                            {Array.from({ length: level.maxWrong }, (_, i) => (
                                <span
                                    key={i}
                                    className={`life ${i < wrongLeft ? "" : "life-lost"}`}
                                >
                                    {i < wrongLeft ? "❤️" : "🖤"}
                                </span>
                            ))}
                        </span>
                    </span>
                    <button
                        className="btn-secondary chip-btn"
                        onClick={() => setMutedState((m) => !m)}
                        title="Звук"
                        style={{ borderRadius: 999, padding: "0.4rem 0.8rem" }}
                    >
                        {muted ? "🔇" : "🔊"}
                    </button>
                </div>

                {/* Прогресс уровня */}
                <div className="progress">
                    <div className="progress-track">
                        <div
                            className="progress-fill"
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                    <div className="progress-label">
                        <span>
                            Уровень {level.id}: {level.name} · слова{" "}
                            {level.lens.join("-")} букв
                        </span>
                        <span>
                            {nextLevel
                                ? `до «${nextLevel.name}»: ${Math.max(0, nextLevel.unlockWins - winsInLevel1)} поб.`
                                : "максимальный уровень!"}
                        </span>
                    </div>
                </div>

                {/* Игровое поле */}
                <div className="board">
                    <HangmanDrawing
                        numberOfGuesses={inCorrectLetters.length}
                        maxWrong={level.maxWrong}
                        isWinner={isWinner}
                        isLoser={isLoser}
                    />
                    <div className="right-col">
                        <div
                            className={`banner ${isWinner ? "win" : ""} ${isLoser ? "lose" : ""}`}
                        >
                            {isWinner && "🎉 Победа! Отличная работа"}
                            {isLoser && "💀 Поражение... Не сдавайся!"}
                        </div>
                        <HangmanWord
                            guessedLetters={guessedLetters}
                            wordToGuess={wordToGuess}
                            reveal={isLoser}
                            hintPositions={hintPositions}
                        />
                        <div className="actions-row">
                            <button
                                className="btn-secondary"
                                onClick={useHint}
                                disabled={gameOver || !canAffordHint}
                                title={
                                    canAffordHint
                                      ? `Открыть букву за ${level.hintCost} очков`
                                      : `Нужно ${level.hintCost} очков`
                                }
                            >
                                💡 Подсказка (−{level.hintCost})
                            </button>
                            <button className="btn-secondary" onClick={() => setShowLevels(true)}>
                                🗺 Уровни
                            </button>
                            <button className="btn-secondary" onClick={() => setShowStats(true)}>
                                📊 Статистика
                            </button>
                            <button className="btn-secondary" onClick={() => startRound()}>
                                🔄 Другое слово
                            </button>
                        </div>
                        <KeyBoard
                            disabled={gameOver}
                            activeLetter={activeLetters}
                            inactiveLetter={inCorrectLetters}
                            addGuessedLetter={addGuessedLetter}
                        />
                    </div>
                </div>
            </div>

            <Confetti burstKey={confettiKey} />

            {/* Модалка повышения уровня */}
            {levelUpTo && (
                <div className="overlay">
                    <div className="modal">
                        <div className="big-emoji">🚀</div>
                        <h2>Новый уровень: {levelUpTo.name}!</h2>
                        <p>
                            Теперь слова состоят из {levelUpTo.lens.join("–")} букв, а ошибок
                            допустимо не более {levelUpTo.maxWrong}.
                        </p>
                        <button
                            className="btn-primary"
                            onClick={() => startRound(levelUpTo)}
                        >
                            Принять вызов
                        </button>
                    </div>
                </div>
            )}

            {/* Модалка конца раунда */}
            {gameOver && !levelUpTo && (
                <div className="overlay">
                    <div className="modal">
                        <div className="big-emoji">{isWinner ? "🎉" : "💀"}</div>
                        <h2>{isWinner ? "Победа!" : "Слово не угадано"}</h2>
                        <p className="word-answer">{wordToGuess}</p>
                        <p>
                            {isWinner ? (
                                <>
                                    Очки за раунд: <b style={{ color: "var(--gold)" }}>{roundScore}</b>
                                    {inCorrectLetters.length === 0 && " · бонус без ошибок!"}
                                </>
                            ) : (
                                <>
                                    Серия сброшена. Попробуй ещё раз — ты ближе, чем кажется!
                                </>
                            )}
                        </p>
                        <button className="btn-primary" onClick={() => startRound()}>
                            Играть снова (Enter)
                        </button>
                    </div>
                </div>
            )}

            {/* Выбор уровня */}
            {showLevels && (
                <div className="overlay" onClick={() => setShowLevels(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2>Выбор уровня</h2>
                        <p>Побеждай на уровне «Новичок», чтобы открывать новые.</p>
                        <div className="levels-grid">
                            {LEVELS.map((lv) => {
                                const open = unlocked(lv);
                                return (
                                    <button
                                        key={lv.id}
                                        className={`level-card ${open ? "" : "locked"} ${
                                            lv.id === level.id ? "current" : ""
                                        }`}
                                        onClick={() => chooseLevel(lv)}
                                        disabled={!open}
                                    >
                                        <div className="lv-num">
                                            {open ? lv.id : "🔒"}
                                        </div>
                                        <div className="lv-name">{lv.name}</div>
                                        <div className="lv-desc">
                                            {lv.lens[0] === lv.lens[lv.lens.length - 1]
                                                ? `${lv.lens[0]} букв`
                                                : `${lv.lens[0]}–${lv.lens[lv.lens.length - 1]} букв`}{" "}
                                            · макс. ошибок {lv.maxWrong}
                                            {!open && ` · нужно ${lv.unlockWins} побед`}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                        <button className="btn-secondary" onClick={() => setShowLevels(false)}>
                            Закрыть
                        </button>
                    </div>
                </div>
            )}

            {/* Статистика */}
            {showStats && (
                <div className="overlay" onClick={() => setShowStats(false)}>
                    <div className="modal" onClick={(e) => e.stopPropagation()}>
                        <h2>📊 Статистика</h2>
                        <div className="stats-grid">
                            <div>
                                <div className="stat-value">{stats.totalScore}</div>
                                <div className="stat-label">всего очков</div>
                            </div>
                            <div>
                                <div className="stat-value">{stats.bestScore}</div>
                                <div className="stat-label">рекорд раунда</div>
                            </div>
                            <div>
                                <div className="stat-value">{stats.gamesWon}</div>
                                <div className="stat-label">побед</div>
                            </div>
                            <div>
                                <div className="stat-value">{stats.gamesLost}</div>
                                <div className="stat-label">поражений</div>
                            </div>
                            <div>
                                <div className="stat-value">{stats.bestStreak}</div>
                                <div className="stat-label">лучшая серия</div>
                            </div>
                        </div>
                        <div className="actions-row">
                            <button className="btn-secondary" onClick={resetProgress}>
                                🗑 Сбросить прогресс
                            </button>
                            <button className="btn-primary" onClick={() => setShowStats(false)}>
                                Продолжить
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default App;
