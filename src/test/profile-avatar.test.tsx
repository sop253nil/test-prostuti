import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PROFILE_PHOTO_INTERVAL, ProfileAvatar } from "@/components/dashboard/ProfileAvatar";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function motionPreference(reduced: boolean) {
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: reduced })));
}

describe("Dashboard profile photo rotation", () => {
  it("alternates the supplied boy and girl photos every five seconds", () => {
    vi.useFakeTimers();
    motionPreference(false);
    render(<ProfileAvatar />);

    const boy = screen.getByTestId("profile-photo-boy");
    const girl = screen.getByTestId("profile-photo-girl");
    expect(boy).toHaveAttribute("data-active", "true");

    act(() => vi.advanceTimersByTime(PROFILE_PHOTO_INTERVAL - 1));
    expect(boy).toHaveAttribute("data-active", "true");
    act(() => vi.advanceTimersByTime(1));
    expect(girl).toHaveAttribute("data-active", "true");
    act(() => vi.advanceTimersByTime(PROFILE_PHOTO_INTERVAL));
    expect(boy).toHaveAttribute("data-active", "true");
  });

  it("stops on the visitor's pause control and resumes on request", () => {
    vi.useFakeTimers();
    motionPreference(false);
    render(<ProfileAvatar />);

    fireEvent.click(screen.getByRole("button", { name: "প্রোফাইল ছবি থামাও" }));
    act(() => vi.advanceTimersByTime(PROFILE_PHOTO_INTERVAL * 2));
    expect(screen.getByTestId("profile-photo-boy")).toHaveAttribute("data-active", "true");

    fireEvent.click(screen.getByRole("button", { name: "প্রোফাইল ছবি চালাও" }));
    act(() => vi.advanceTimersByTime(PROFILE_PHOTO_INTERVAL));
    expect(screen.getByTestId("profile-photo-girl")).toHaveAttribute("data-active", "true");
  });

  it("does not start automatically with reduced motion", () => {
    vi.useFakeTimers();
    motionPreference(true);
    render(<ProfileAvatar />);

    act(() => vi.advanceTimersByTime(PROFILE_PHOTO_INTERVAL * 3));
    expect(screen.getByTestId("profile-photo-boy")).toHaveAttribute("data-active", "true");
    expect(screen.getByRole("button", { name: "প্রোফাইল ছবি চালাও" })).toBeVisible();
  });
});
