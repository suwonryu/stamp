import { act, fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";
import countriesData from "./data.json";
import spriteMap from "./assets/flags/sprite/flags-sprite-map.json";

const capitalByCountry = new Map(
  countriesData.map((country) => [country.국가, country.수도])
);

describe("Nation quiz flow", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    window.localStorage.clear();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
    window.localStorage.clear();
  });

  test("renders country heading and 3 choices", () => {
    render(<App />);

    const countryHeading = screen.getByRole("heading", { level: 1 });
    const choiceButtons = screen.getAllByRole("button");

    expect(countryHeading).toBeInTheDocument();
    expect(countryHeading).not.toHaveTextContent(/^$/);
    expect(choiceButtons).toHaveLength(3);
  });

  test("renders flag sprite with accessible role and label", () => {
    render(<App />);

    const countryName = screen.getByRole("heading", { level: 1 }).textContent;
    expect(
      screen.getByRole("img", { name: `${countryName} 국기` }),
    ).toBeInTheDocument();
  });

  test("shows correct state when selecting the right answer", () => {
    render(<App />);

    const countryName = screen.getByRole("heading", { level: 1 }).textContent;
    const correctCapital = capitalByCountry.get(countryName);

    const correctButton = screen.getByRole("button", { name: correctCapital });
    fireEvent.click(correctButton);

    expect(correctButton).toHaveClass("is-correct");
    expect(within(correctButton).getByText("✔")).toBeInTheDocument();

    screen.getAllByRole("button").forEach((button) => {
      expect(button).toBeDisabled();
    });
  });

  test("shows wrong state when selecting an incorrect answer", () => {
    render(<App />);

    const countryName = screen.getByRole("heading", { level: 1 }).textContent;
    const correctCapital = capitalByCountry.get(countryName);

    const wrongButton = screen
      .getAllByRole("button")
      .find((button) => button.textContent !== correctCapital);

    fireEvent.click(wrongButton);

    expect(wrongButton).toHaveClass("is-wrong");
    expect(within(wrongButton).getByText("✖")).toBeInTheDocument();

    const correctButton = screen.getByRole("button", { name: correctCapital });
    expect(correctButton).toHaveClass("is-correct");
    expect(within(correctButton).getByText("✔")).toBeInTheDocument();
  });

  test("reveals answer and timeout state when no choice is selected", () => {
    render(<App />);

    const countryName = screen.getByRole("heading", { level: 1 }).textContent;
    const correctCapital = capitalByCountry.get(countryName);

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    const correctButton = screen.getByRole("button", { name: correctCapital });
    expect(correctButton).toHaveClass("is-correct");
    expect(within(correctButton).getByText("✔")).toBeInTheDocument();
  });

  test("loads best streak from localStorage", () => {
    window.localStorage.setItem("nationQuizBestStreak", "7");
    render(<App />);

    expect(screen.getByText("최고 기록 7")).toBeInTheDocument();
  });

  test("updates and persists best streak after correct answer", () => {
    render(<App />);

    const countryName = screen.getByRole("heading", { level: 1 }).textContent;
    const correctCapital = capitalByCountry.get(countryName);
    const correctButton = screen.getByRole("button", { name: correctCapital });

    fireEvent.click(correctButton);

    expect(screen.getByText("최고 기록 1")).toBeInTheDocument();
    expect(window.localStorage.getItem("nationQuizBestStreak")).toBe("1");
  });

  test("keeps rendering when a flag id is missing in sprite map", () => {
    const injectedCountry = {
      국가: "테스트국",
      수도: "테스트수도",
      국기: "missing-flag-id",
    };
    countriesData.push(injectedCountry);

    const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.999999);
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    try {
      render(<App />);

      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        injectedCountry.국가,
      );
      expect(
        screen.queryByRole("img", { name: `${injectedCountry.국가} 국기` }),
      ).not.toBeInTheDocument();
      expect(screen.getAllByRole("button")).toHaveLength(3);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(injectedCountry.국기),
      );
    } finally {
      warnSpy.mockRestore();
      randomSpy.mockRestore();
      countriesData.pop();
    }
  });
});

describe("Sprite map integrity", () => {
  test("maps every country flag id from data.json", () => {
    const dataFlagIds = new Set(countriesData.map((country) => country.국기));
    const spriteFlagIds = Object.keys(spriteMap.flags);

    expect(dataFlagIds.size).toBe(195);
    expect(spriteFlagIds).toHaveLength(dataFlagIds.size);

    dataFlagIds.forEach((flagId) => {
      expect(spriteMap.flags[flagId]).toBeDefined();
    });
  });
});
