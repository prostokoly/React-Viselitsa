type HangmanWordProps = {
    guessedLetters: string[];
    wordToGuess: string;
    reveal?: boolean;
    /** Позиции букв, открытые подсказкой (золотые) */
    hintPositions?: number[];
};

const HangmanWord = ({
    guessedLetters,
    wordToGuess,
    reveal = false,
    hintPositions = [],
}: HangmanWordProps) => {
    return (
        <div className="word-row">
            {wordToGuess.split("").map((letter, index) => {
                const guessed = guessedLetters.includes(letter);
                const hinted = hintPositions.includes(index);
                const visible = guessed || hinted || reveal;
                return (
                    <span
                        key={`${wordToGuess}-${index}`}
                        className={[
                            "cell",
                            visible ? "opened" : "",
                            reveal && !guessed && !hinted ? "revealed-wrong" : "",
                        ]
                            .filter(Boolean)
                            .join(" ")}
                        style={{ animationDelay: `${index * 0.05}s` }}
                    >
                        <span className={hinted && !guessed ? "hint-letter" : undefined}>
                            {letter}
                        </span>
                    </span>
                );
            })}
        </div>
    );
};

export default HangmanWord;
