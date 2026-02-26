import React, { useEffect, useRef, useState } from "react";
import countriesData from "./data.json";
import flagSpriteImage from "./assets/flags/sprite/flags-sprite@2x.png";
import flagSpriteMap from "./assets/flags/sprite/flags-sprite-map.json";

const ROUND_TIMEOUT_MS = 5000;
const RESULT_DELAY_MS = 1500;
const FADE_DURATION_MS = 500;
const STREAK_MILESTONE = 10;
const MILESTONE_EFFECT_MS = 2200;
const BEST_STREAK_STORAGE_KEY = "nationQuizBestStreak";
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

function Nation() {
  const initialCountryRef = useRef(getRandomCountry());

  const [currentCountry, setCurrentCountry] = useState(
    initialCountryRef.current,
  );
  const [choices, setChoices] = useState(() =>
    getChoicesForCountry(initialCountryRef.current),
  );
  const [fadeClass, setFadeClass] = useState("fade-in");
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [roundState, setRoundState] = useState("active");
  const [resultState, setResultState] = useState(null);
  const [revealedAnswer, setRevealedAnswer] = useState(false);
  const [remainingMs, setRemainingMs] = useState(ROUND_TIMEOUT_MS);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(() => getStoredBestStreak());
  const [milestoneStreak, setMilestoneStreak] = useState(null);

  const currentCountryRef = useRef(currentCountry);
  const streakRef = useRef(streak);
  const roundStateRef = useRef(roundState);
  const transitionLockedRef = useRef(false);
  const unmountedRef = useRef(false);

  const timeoutRef = useRef(null);
  const nextRoundTimeoutRef = useRef(null);
  const activateRoundTimeoutRef = useRef(null);
  const milestoneTimeoutRef = useRef(null);
  const remainingIntervalRef = useRef(null);
  const roundDeadlineRef = useRef(Date.now() + ROUND_TIMEOUT_MS);

  const flagId = currentCountry?.국기;
  const flagStyle = resolveFlagStyle(flagId);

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
    setRoundState("transition");
    setResultState(null);
    setRevealedAnswer(false);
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

  const handleSelect = (choice) => {
    if (roundStateRef.current !== "active") return;

    setRemainingMs(Math.max(0, roundDeadlineRef.current - Date.now()));
    setSelectedChoice(choice);
    setRoundState("answered");

    const isCorrect = choice === currentCountryRef.current?.수도;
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

  const getChoiceClassName = (choice) => {
    const classNames = ["choice-button"];
    const isCorrectChoice = choice === currentCountry?.수도;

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

  return (
    <div className="wrapper">
      <div className={`item ${fadeClass}`}>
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

        <div className="choices" role="group" aria-label="수도 보기">
          {choices.map((choice) => (
            <button
              key={`${currentCountry.국가}-${choice}`}
              type="button"
              className={getChoiceClassName(choice)}
              onClick={() => handleSelect(choice)}
              disabled={roundState !== "active"}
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
