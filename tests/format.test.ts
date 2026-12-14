import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countdownTo, formatCountdown, formatTime } from "../src/lib/format";

describe("countdownTo + formatCountdown", () => {
  const now = new Date("2026-06-14T12:00:00Z").getTime();

  it("shows days for matches more than a day out (regression: was 1152:16:13)", () => {
    const kickoff = new Date(now + 2 * 86_400_000 + 4 * 3_600_000 + 30 * 60_000).toISOString();
    assert.equal(formatCountdown(countdownTo(kickoff, now)), "2d 04h 30m");
  });

  it("shows hours under a day", () => {
    const kickoff = new Date(now + 5 * 3_600_000 + 12 * 60_000 + 9_000).toISOString();
    assert.equal(formatCountdown(countdownTo(kickoff, now)), "5h 12m 09s");
  });

  it("shows minutes under an hour", () => {
    const kickoff = new Date(now + 7 * 60_000 + 5_000).toISOString();
    assert.equal(formatCountdown(countdownTo(kickoff, now)), "7m 05s");
  });

  it("never renders a negative countdown", () => {
    const past = new Date(now - 60_000).toISOString();
    const parts = countdownTo(past, now);
    assert.equal(parts.elapsed, true);
    assert.equal(formatCountdown(parts), "Any moment now");
  });
});

describe("formatTime", () => {
  it("renders a consistent HH:MM in the app timezone", () => {
    const rendered = formatTime("2026-06-14T13:30:00Z");
    assert.match(rendered, /^\d{2}:\d{2}$/);
  });
});
