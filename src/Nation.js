import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import countriesData from "./data.json";
import flagSpriteImage from "./assets/flags/sprite/flags-sprite@2x.png";
import flagSpriteMap from "./assets/flags/sprite/flags-sprite-map.json";

const ROUND_TIMEOUT_MS = 5000;
const RESULT_DELAY_MS = 1500;
const FADE_DURATION_MS = 500;
const STREAK_MILESTONE = 10;
const MILESTONE_EFFECT_MS = 2200;
const BEST_STREAK_STORAGE_KEY = "nationQuizBestStreak";
const MOBILE_BREAKPOINT_PX = 600;
const KEYBOARD_OFFSET_THRESHOLD_PX = 120;
const QUESTION_MODES = {
  MULTIPLE: "multiple",
  SUBJECTIVE: "subjective",
};
const FIREWORK_COLORS = [
  "#ff6b6b",
  "#ffd166",
  "#06d6a0",
  "#4cc9f0",
  "#4361ee",
  "#f72585",
];
const FIREWORK_SPARKS = Array.from({ length: 28 }, (_, index) => {
  const angleDeg = -130 + (index * 170) / 27;
  const angle = (angleDeg * Math.PI) / 180;
  const distance = 58 + (index % 7) * 14;

  return {
    id: `spark-${index}`,
    tx: `${(Math.cos(angle) * distance).toFixed(1)}px`,
    ty: `${(Math.sin(angle) * distance).toFixed(1)}px`,
    drop: `${18 + (index % 4) * 8}px`,
    delay: `${(index % 7) * 0.03}s`,
    duration: `${1.05 + (index % 5) * 0.16}s`,
    size: `${4 + (index % 4) * 2}px`,
    color: FIREWORK_COLORS[index % FIREWORK_COLORS.length],
  };
});

const spriteMeta = flagSpriteMap?.meta ?? {};
const spriteColumns = Number(spriteMeta.columns) || 0;
const spriteRows = Number(spriteMeta.rows) || 0;
const spriteScaleX =
  spriteMeta.cellWidth && spriteMeta.displayWidth
    ? spriteMeta.cellWidth / spriteMeta.displayWidth
    : 2;
const spriteScaleY =
  spriteMeta.cellHeight && spriteMeta.displayHeight
    ? spriteMeta.cellHeight / spriteMeta.displayHeight
    : 2;
const spriteBackgroundSize = `${(spriteMeta.spriteWidth || 0) / spriteScaleX}px ${
  (spriteMeta.spriteHeight || 0) / spriteScaleY
}px`;
const warnedMissingFlagIds = new Set();
let preloadSpritePromise = null;

const getSpritePositionPercent = (index, totalCells) => {
  if (!Number.isFinite(index) || totalCells <= 1) return 0;
  return (index / (totalCells - 1)) * 100;
};

const getStoredBestStreak = () => {
  try {
    const stored = window.localStorage.getItem(BEST_STREAK_STORAGE_KEY);
    const parsed = Number.parseInt(stored ?? "", 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch (error) {
    return 0;
  }
};

const shuffleArray = (array) => {
  const copied = [...array];
  for (let i = copied.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copied[i], copied[j]] = [copied[j], copied[i]];
  }
  return copied;
};

const getRandomCountry = (excludeCountryName) => {
  if (countriesData.length <= 1) return countriesData[0];

  let nextCountry;
  do {
    const randomIndex = Math.floor(Math.random() * countriesData.length);
    nextCountry = countriesData[randomIndex];
  } while (nextCountry?.국가 === excludeCountryName);

  return nextCountry;
};

const getChoicesForCountry = (country) => {
  const correctCapital = country?.수도;
  if (!correctCapital) return [];

  const wrongCandidates = Array.from(
    new Set(
      countriesData
        .map((item) => item?.수도)
        .filter((capital) => capital && capital !== correctCapital),
    ),
  );

  const selectedWrong = shuffleArray(wrongCandidates).slice(0, 2);
  const choiceSet = Array.from(new Set([correctCapital, ...selectedWrong]));

  return shuffleArray(choiceSet).slice(0, 3);
};

const normalizeAnswer = (value) =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();

const preloadFlagSprite = () => {
  if (preloadSpritePromise) return preloadSpritePromise;

  preloadSpritePromise = new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = flagSpriteImage;
  });

  return preloadSpritePromise;
};

const resolveFlagStyle = (flagId) => {
  if (typeof flagId !== "string") return null;

  const sprite = flagSpriteMap?.flags?.[flagId];
  if (!sprite) {
    if (!warnedMissingFlagIds.has(flagId)) {
      warnedMissingFlagIds.add(flagId);
      // eslint-disable-next-line no-console
      console.warn(`Missing sprite coordinates for flag id: ${flagId}`);
    }
    return null;
  }

  if (
    spriteColumns > 0 &&
    spriteRows > 0 &&
    spriteMeta.cellWidth &&
    spriteMeta.cellHeight
  ) {
    const spriteColumn = sprite.x / spriteMeta.cellWidth;
    const spriteRow = sprite.y / spriteMeta.cellHeight;

    return {
      backgroundImage: `url(${flagSpriteImage})`,
      backgroundRepeat: "no-repeat",
      backgroundPosition: `${getSpritePositionPercent(
        spriteColumn,
        spriteColumns,
      )}% ${getSpritePositionPercent(spriteRow, spriteRows)}%`,
      backgroundSize: `${spriteColumns * 100}% ${spriteRows * 100}%`,
    };
  }

  return {
    backgroundImage: `url(${flagSpriteImage})`,
    backgroundRepeat: "no-repeat",
    backgroundPosition: `-${sprite.x / spriteScaleX}px -${
      sprite.y / spriteScaleY
    }px`,
    backgroundSize: spriteBackgroundSize,
  };
};

const MultipleChoiceIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4" y="5" width="3" height="3" rx="1" />
    <rect x="4" y="10.5" width="3" height="3" rx="1" />
    <rect x="4" y="16" width="3" height="3" rx="1" />
    <path d="M9.5 6.5h10" />
    <path d="M9.5 12h10" />
    <path d="M9.5 17.5h10" />
  </svg>
);

const SubjectiveIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="6" width="18" height="12" rx="3" />
    <path d="M7 10.5h.01" />
    <path d="M10 10.5h.01" />
    <path d="M13 10.5h.01" />
    <path d="M16 10.5h.01" />
    <path d="M7 13.5h10" />
  </svg>
);

const QUESTION_MODE_OPTIONS = {
  [QUESTION_MODES.MULTIPLE]: {
    label: "객관식",
    description: "보기 선택",
    toggleDescription: "주관식으로 전환",
    Icon: MultipleChoiceIcon,
  },
  [QUESTION_MODES.SUBJECTIVE]: {
    label: "주관식",
    description: "직접 입력",
    toggleDescription: "객관식으로 전환",
    Icon: SubjectiveIcon,
  },
};

function Nation() {
  const initialCountryRef = useRef(getRandomCountry());

  const [currentCountry, setCurrentCountry] = useState(
    initialCountryRef.current,
  );
  const [choices, setChoices] = useState(() =>
    getChoicesForCountry(initialCountryRef.current),
  );
  const [questionMode, setQuestionMode] = useState(QUESTION_MODES.MULTIPLE);
  const [fadeClass, setFadeClass] = useState("fade-in");
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [subjectiveAnswer, setSubjectiveAnswer] = useState("");
  const [roundState, setRoundState] = useState("active");
  const [resultState, setResultState] = useState(null);
  const [revealedAnswer, setRevealedAnswer] = useState(false);
  const [hoverEnabled, setHoverEnabled] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [isTextInputFocused, setIsTextInputFocused] = useState(false);
  const [remainingMs, setRemainingMs] = useState(ROUND_TIMEOUT_MS);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(() => getStoredBestStreak());
  const [milestoneStreak, setMilestoneStreak] = useState(null);

  const currentCountryRef = useRef(currentCountry);
  const streakRef = useRef(streak);
  const roundStateRef = useRef(roundState);
  const transitionLockedRef = useRef(false);
  const unmountedRef = useRef(false);
  const answerInputRef = useRef(null);

  const timeoutRef = useRef(null);
  const nextRoundTimeoutRef = useRef(null);
  const activateRoundTimeoutRef = useRef(null);
  const milestoneTimeoutRef = useRef(null);
  const remainingIntervalRef = useRef(null);
  const roundDeadlineRef = useRef(Date.now() + ROUND_TIMEOUT_MS);

  const flagId = currentCountry?.국기;
  const flagStyle = resolveFlagStyle(flagId);
  const isSubjectiveMode = questionMode === QUESTION_MODES.SUBJECTIVE;
  const hasSubjectiveAnswer = normalizeAnswer(subjectiveAnswer).length > 0;
  const isMobileTextEntryActive =
    isSubjectiveMode &&
    isTextInputFocused &&
    keyboardOffset > 0 &&
    window.innerWidth <= MOBILE_BREAKPOINT_PX;

  /* eslint-disable react-hooks/exhaustive-deps */
  useEffect(() => {
    currentCountryRef.current = currentCountry;
  }, [currentCountry]);

  useEffect(() => {
    streakRef.current = streak;
  }, [streak]);

  useEffect(() => {
    roundStateRef.current = roundState;
  }, [roundState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        BEST_STREAK_STORAGE_KEY,
        String(bestStreak),
      );
    } catch (error) {
      // noop
    }
  }, [bestStreak]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;

    const updateKeyboardOffset = () => {
      const nextKeyboardOffset = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );

      setKeyboardOffset(
        nextKeyboardOffset > KEYBOARD_OFFSET_THRESHOLD_PX
          ? nextKeyboardOffset
          : 0,
      );
    };

    updateKeyboardOffset();
    viewport.addEventListener("resize", updateKeyboardOffset);
    viewport.addEventListener("scroll", updateKeyboardOffset);
    window.addEventListener("resize", updateKeyboardOffset);

    return () => {
      viewport.removeEventListener("resize", updateKeyboardOffset);
      viewport.removeEventListener("scroll", updateKeyboardOffset);
      window.removeEventListener("resize", updateKeyboardOffset);
    };
  }, []);

  useEffect(() => {
    const updateRemainingTime = () => {
      const nextRemainingMs = Math.max(
        0,
        roundDeadlineRef.current - Date.now(),
      );
      setRemainingMs(nextRemainingMs);
    };

    clearInterval(remainingIntervalRef.current);
    remainingIntervalRef.current = null;

    if (roundState !== "active") {
      return undefined;
    }

    updateRemainingTime();
    remainingIntervalRef.current = setInterval(updateRemainingTime, 50);

    return () => {
      clearInterval(remainingIntervalRef.current);
      remainingIntervalRef.current = null;
    };
  }, [roundState]);

  useLayoutEffect(() => {
    if (!isSubjectiveMode || roundState !== "active") return undefined;

    if (unmountedRef.current) return undefined;

    focusAnswerInput();

    return undefined;
  }, [isSubjectiveMode, roundState, currentCountry]);

  const clearRoundTimeout = () => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  };

  const clearNextRoundTimeout = () => {
    clearTimeout(nextRoundTimeoutRef.current);
    nextRoundTimeoutRef.current = null;
  };

  const clearActivateRoundTimeout = () => {
    clearTimeout(activateRoundTimeoutRef.current);
    activateRoundTimeoutRef.current = null;
  };

  const clearMilestoneTimeout = () => {
    clearTimeout(milestoneTimeoutRef.current);
    milestoneTimeoutRef.current = null;
  };

  const focusAnswerInput = () => {
    const answerInput = answerInputRef.current;
    if (!(answerInput instanceof HTMLInputElement)) return false;

    answerInput.focus({ preventScroll: true });
    const inputLength = answerInput.value.length;
    answerInput.setSelectionRange(inputLength, inputLength);

    return document.activeElement === answerInput;
  };

  const blurActiveElement = ({ includeAnswerInput = true } = {}) => {
    const activeElement = document.activeElement;
    const shouldBlurAnswerInput =
      includeAnswerInput && activeElement?.classList.contains("answer-input");

    if (
      activeElement instanceof HTMLElement &&
      (activeElement.classList.contains("choice-button") ||
        shouldBlurAnswerInput ||
        activeElement.classList.contains("mode-button"))
    ) {
      activeElement.blur();
    }
  };

  const triggerMilestoneEffect = (value) => {
    clearMilestoneTimeout();
    setMilestoneStreak(value);

    milestoneTimeoutRef.current = setTimeout(() => {
      setMilestoneStreak(null);
      milestoneTimeoutRef.current = null;
    }, MILESTONE_EFFECT_MS);
  };

  const scheduleRoundTimeout = () => {
    clearRoundTimeout();
    roundDeadlineRef.current = Date.now() + ROUND_TIMEOUT_MS;
    setRemainingMs(ROUND_TIMEOUT_MS);

    timeoutRef.current = setTimeout(() => {
      if (unmountedRef.current || roundStateRef.current !== "active") return;

      blurActiveElement({ includeAnswerInput: !isSubjectiveMode });
      setRoundState("timeout");
      setResultState("timeout");
      setRevealedAnswer(true);
      setRemainingMs(0);
      streakRef.current = 0;
      setStreak(0);

      clearNextRoundTimeout();
      nextRoundTimeoutRef.current = setTimeout(() => {
        startRound();
      }, RESULT_DELAY_MS);
    }, ROUND_TIMEOUT_MS);
  };

  const startRound = async () => {
    if (unmountedRef.current || transitionLockedRef.current) return;

    transitionLockedRef.current = true;
    clearRoundTimeout();
    clearNextRoundTimeout();
    clearActivateRoundTimeout();
    blurActiveElement({ includeAnswerInput: !isSubjectiveMode });

    setFadeClass("fade-out");

    const nextCountry = getRandomCountry(currentCountryRef.current?.국가);

    await new Promise((resolve) => {
      setTimeout(resolve, FADE_DURATION_MS);
    });
    await preloadFlagSprite();

    if (unmountedRef.current) {
      transitionLockedRef.current = false;
      return;
    }

    setCurrentCountry(nextCountry);
    setChoices(getChoicesForCountry(nextCountry));
    setSelectedChoice(null);
    setSubjectiveAnswer("");
    setRoundState("transition");
    setResultState(null);
    setRevealedAnswer(false);
    setHoverEnabled(false);
    setIsTextInputFocused(false);
    setFadeClass("fade-in");
    setRemainingMs(ROUND_TIMEOUT_MS);

    activateRoundTimeoutRef.current = setTimeout(() => {
      if (unmountedRef.current) {
        transitionLockedRef.current = false;
        return;
      }

      setRoundState("active");
      transitionLockedRef.current = false;
      scheduleRoundTimeout();
    }, FADE_DURATION_MS);
  };

  useEffect(() => {
    // StrictMode의 mount/cleanup 재실행에서도 정상 동작하도록 매번 초기화합니다.
    unmountedRef.current = false;
    scheduleRoundTimeout();

    return () => {
      unmountedRef.current = true;
      clearRoundTimeout();
      clearNextRoundTimeout();
      clearActivateRoundTimeout();
      clearMilestoneTimeout();
      clearInterval(remainingIntervalRef.current);
      remainingIntervalRef.current = null;
    };
  }, []);
  /* eslint-enable react-hooks/exhaustive-deps */

  const submitAnswer = (answer) => {
    if (roundStateRef.current !== "active") return;

    const submittedAnswer = String(answer ?? "");
    const normalizedAnswer = normalizeAnswer(answer);
    if (!normalizedAnswer) return;

    setRemainingMs(Math.max(0, roundDeadlineRef.current - Date.now()));
    setSelectedChoice(submittedAnswer);
    setRoundState("answered");

    const isCorrect =
      normalizedAnswer === normalizeAnswer(currentCountryRef.current?.수도);
    setResultState(isCorrect ? "correct" : "wrong");
    setRevealedAnswer(!isCorrect);
    if (isCorrect) {
      const nextStreak = streakRef.current + 1;
      streakRef.current = nextStreak;
      setStreak(nextStreak);
      setBestStreak((prevBest) =>
        nextStreak > prevBest ? nextStreak : prevBest,
      );
      if (nextStreak % STREAK_MILESTONE === 0) {
        triggerMilestoneEffect(nextStreak);
      }
    } else {
      streakRef.current = 0;
      setStreak(0);
    }

    clearRoundTimeout();
    clearNextRoundTimeout();
    clearActivateRoundTimeout();
    nextRoundTimeoutRef.current = setTimeout(() => {
      startRound();
    }, RESULT_DELAY_MS);
  };

  const handleSelect = (choice, event) => {
    if (event?.detail > 0 && event.currentTarget instanceof HTMLButtonElement) {
      event.currentTarget.blur();
    }

    submitAnswer(choice);
  };

  const handleSubjectiveSubmit = (event) => {
    event.preventDefault();
    submitAnswer(subjectiveAnswer);
  };

  const handleModeChange = (nextMode, options = {}) => {
    if (roundStateRef.current !== "active" || nextMode === questionMode) return;

    if (nextMode === QUESTION_MODES.SUBJECTIVE) {
      flushSync(() => {
        setQuestionMode(nextMode);
      });
      if (options.immediateFocus) {
        focusAnswerInput();
      }
      return;
    }

    if (nextMode !== QUESTION_MODES.SUBJECTIVE) {
      setIsTextInputFocused(false);
      setKeyboardOffset(0);
      answerInputRef.current?.blur();
    }

    setQuestionMode(nextMode);
  };

  const handleModeTogglePointerDown = (event) => {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;

    event.preventDefault();
    handleModeChange(nextMode, { immediateFocus: true });
  };

  const getChoiceClassName = (choice) => {
    const classNames = ["choice-button"];
    const isCorrectChoice = choice === currentCountry?.수도;

    if (hoverEnabled) {
      classNames.push("is-hover-enabled");
    }

    if (selectedChoice === choice) {
      classNames.push("is-selected");
    }

    if (resultState === "correct" && selectedChoice === choice) {
      classNames.push("is-correct");
    }

    if (resultState === "wrong" && selectedChoice === choice) {
      classNames.push("is-wrong");
    }

    if (
      (resultState === "wrong" || resultState === "timeout") &&
      revealedAnswer
    ) {
      if (isCorrectChoice) {
        classNames.push("is-correct");
      }
    }

    if (roundState !== "active") {
      classNames.push("is-disabled");
    }

    return classNames.join(" ");
  };

  const getChoiceIcon = (choice) => {
    const isCorrectChoice = choice === currentCountry?.수도;

    if (resultState === "correct" && selectedChoice === choice) {
      return "✔";
    }

    if (resultState === "wrong") {
      if (selectedChoice === choice) return "✖";
      if (revealedAnswer && isCorrectChoice) return "✔";
    }

    if (resultState === "timeout" && revealedAnswer && isCorrectChoice) {
      return "✔";
    }

    return null;
  };

  const progressPercent = Math.max(
    0,
    Math.min(100, (remainingMs / ROUND_TIMEOUT_MS) * 100),
  );
  const subjectiveInputClassName = [
    "answer-input",
    resultState === "correct" ? "is-correct" : "",
    resultState === "wrong" ? "is-wrong" : "",
    resultState === "timeout" ? "is-timeout" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const subjectiveFeedbackText =
    resultState === "correct"
      ? "정답입니다!"
      : resultState === "wrong"
        ? `정답은 ${currentCountry?.수도}`
        : resultState === "timeout"
          ? `시간 종료! 정답은 ${currentCountry?.수도}`
          : null;
  const currentModeMeta = QUESTION_MODE_OPTIONS[questionMode];
  const nextMode =
    questionMode === QUESTION_MODES.MULTIPLE
      ? QUESTION_MODES.SUBJECTIVE
      : QUESTION_MODES.MULTIPLE;
  const CurrentModeIcon = currentModeMeta.Icon;

  return (
    <div
      className={`wrapper ${isMobileTextEntryActive ? "is-mobile-text-entry-active" : ""}`}
      style={{ "--keyboard-offset": `${keyboardOffset}px` }}
    >
      <div className={`item ${fadeClass}`}>
        <div className="mode-switch">
          <button
            type="button"
            className="mode-button is-active"
            onPointerDown={handleModeTogglePointerDown}
            onClick={() => handleModeChange(nextMode)}
            aria-label={currentModeMeta.toggleDescription}
            disabled={roundState !== "active"}
          >
            <span className="mode-icon">
              <CurrentModeIcon />
            </span>
            <span className="mode-copy">
              <span className="mode-label">{currentModeMeta.label}</span>
              <span className="mode-description">
                {currentModeMeta.description}
              </span>
            </span>
            <span className="mode-toggle-hint">
              {currentModeMeta.toggleDescription}
            </span>
          </button>
        </div>
        <div className="flag-frame">
          {flagStyle && (
            <div
              key={flagId}
              className="flag-sprite"
              role="img"
              aria-label={`${currentCountry.국가} 국기`}
              style={flagStyle}
            />
          )}
        </div>
        <h1>{currentCountry.국가}</h1>

        <div
          className={`quiz-panel ${isSubjectiveMode ? "is-hidden" : ""}`}
          aria-hidden={isSubjectiveMode}
        >
          <div
            className="choices"
            role="group"
            aria-label="수도 보기"
            onPointerMove={(event) => {
              if (event.pointerType === "mouse" && !hoverEnabled) {
                setHoverEnabled(true);
              }
            }}
          >
            {choices.map((choice) => (
              <button
                key={`${currentCountry.국가}-${choice}`}
                type="button"
                className={getChoiceClassName(choice)}
                onClick={(event) => handleSelect(choice, event)}
                disabled={isSubjectiveMode || roundState !== "active"}
              >
                <span className="choice-label">{choice}</span>
                {getChoiceIcon(choice) && (
                  <span className="choice-icon" aria-hidden="true">
                    {getChoiceIcon(choice)}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        <div
          className={`quiz-panel ${isSubjectiveMode ? "" : "is-hidden"}`}
          aria-hidden={!isSubjectiveMode}
        >
          <form className="subjective-form" onSubmit={handleSubjectiveSubmit}>
            <label className="sr-only" htmlFor="capital-answer">
              수도 입력
            </label>
            <div className="subjective-input-row">
              <input
                id="capital-answer"
                ref={answerInputRef}
                type="text"
                className={subjectiveInputClassName}
                value={subjectiveAnswer}
                onChange={(event) => setSubjectiveAnswer(event.target.value)}
                onFocus={() => setIsTextInputFocused(true)}
                onBlur={() => setIsTextInputFocused(false)}
                placeholder="수도를 직접 입력해 보세요"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                autoComplete="off"
                autoFocus={isSubjectiveMode && roundState === "active"}
                disabled={!isSubjectiveMode || roundState !== "active"}
                aria-describedby="capital-answer-helper"
              />
              <button
                type="submit"
                className="submit-button"
                disabled={
                  !isSubjectiveMode ||
                  roundState !== "active" ||
                  !hasSubjectiveAnswer
                }
                aria-label="답안 제출"
              >
                확인
              </button>
            </div>
            <p id="capital-answer-helper" className="subjective-helper">
              국가 이름을 보고 수도를 직접 입력해 보세요.
            </p>
          </form>
          {subjectiveFeedbackText && (
            <div
              className={`subjective-feedback is-${resultState}`}
              role="status"
              aria-live="polite"
            >
              <strong>
                {resultState === "correct"
                  ? "정답입니다!"
                  : resultState === "wrong"
                    ? "아쉽지만 오답입니다."
                    : "시간이 종료됐습니다."}
              </strong>
              {resultState !== "correct" && (
                <span>{subjectiveFeedbackText}</span>
              )}
            </div>
          )}
        </div>
      </div>
      {milestoneStreak && (
        <div className="fireworks-screen" aria-hidden="true">
          {["left", "right"].map((side) => (
            <div key={side} className={`firework-burst is-${side}`}>
              <span className="firework-core" />
              {FIREWORK_SPARKS.map((spark) => (
                <span
                  key={`${side}-${spark.id}`}
                  className="firework-spark"
                  style={{
                    "--dir": side === "left" ? 1 : -1,
                    "--tx": spark.tx,
                    "--ty": spark.ty,
                    "--drop": spark.drop,
                    "--delay": spark.delay,
                    "--duration": spark.duration,
                    "--size": spark.size,
                    "--color": spark.color,
                  }}
                />
              ))}
            </div>
          ))}
          <div className="fireworks-center-text">{milestoneStreak} 연속!</div>
        </div>
      )}
      <div className="bottom-streak">
        <span
          className={`streak-badge ${milestoneStreak ? "is-milestone" : ""}`}
        >
          연속 정답 {streak}
        </span>
        <span className="streak-badge is-best">최고 기록 {bestStreak}</span>
        {milestoneStreak && (
          <span className="streak-milestone">{milestoneStreak} 연속 달성!</span>
        )}
      </div>
      <div className="bottom-timer">
        <div
          className="bottom-timer-track"
          role="progressbar"
          aria-label="남은 시간"
          aria-valuemin={0}
          aria-valuemax={ROUND_TIMEOUT_MS}
          aria-valuenow={Math.round(remainingMs)}
          aria-valuetext={`${(remainingMs / 1000).toFixed(1)}초`}
        >
          <div
            className="bottom-timer-fill"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default Nation;
