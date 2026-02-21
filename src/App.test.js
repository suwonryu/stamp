import { act, fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";
import countriesData from "./data.json";

const capitalByCountry = new Map(
  countriesData.map((country) => [country.국가, country.수도])
);

describe("Nation quiz flow", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  test("renders country heading and 3 choices", () => {
    render(<App />);

    const countryHeading = screen.getByRole("heading", { level: 1 });
    const choiceButtons = screen.getAllByRole("button");

    expect(countryHeading).toBeInTheDocument();
    expect(countryHeading).not.toHaveTextContent(/^$/);
    expect(choiceButtons).toHaveLength(3);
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
});
