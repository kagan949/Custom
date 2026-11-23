/**
 * Verifies the focus-timer state machine without a browser.
 * Run with: npx tsx scripts/test-timer.ts
 */
import { useTimerStore, POMODORO_PRESETS } from "../src/store/timer-store";

const failures: string[] = [];
function check(name: string, ok: boolean, info?: string) {
  if (!ok) failures.push(`${name}${info ? ` — ${info}` : ""}`);
}

const store = useTimerStore;

// default preset duration
store.getState().setMode("focus");
store.getState().setPreset("25/5");
check("25/5 preset sets 25 minutes", store.getState().remaining === 25 * 60, String(store.getState().remaining));

store.getState().setPreset("50/10");
check("50/10 preset sets 50 minutes", store.getState().remaining === 50 * 60, String(store.getState().remaining));

store.getState().setPreset("90/15");
check("90/15 preset sets 90 minutes", store.getState().remaining === 90 * 60, String(store.getState().remaining));

// start / pause keeps the remaining time
store.getState().setPreset("25/5");
store.getState().start();
check("start switches to running", store.getState().status === "running");
store.getState().pause();
check("pause keeps time", store.getState().status === "paused" && store.getState().remaining > 0);
store.getState().resume();
check("resume restarts running", store.getState().status === "running");

// completing a work phase returns the minutes and moves to break
store.setState({ remaining: 0, status: "running" });
const completed = store.getState().completePhase();
check("completePhase returns logged minutes", completed?.minutes === 25, JSON.stringify(completed));
check("phase moves to break", store.getState().phase === "break");
check("break length matches preset", store.getState().remaining === 5 * 60, String(store.getState().remaining));

// skip break
store.getState().skipPhase();
check("skip break returns to work", store.getState().phase === "work" && store.getState().status === "idle");

// custom timer
store.getState().setMode("custom");
store.getState().setCustomMinutes(12);
check("custom timer uses custom minutes", store.getState().remaining === 12 * 60, String(store.getState().remaining));
store.setState({ remaining: 0, status: "running" });
const custom = store.getState().completePhase();
check("custom completion logs 12 minutes", custom?.minutes === 12, JSON.stringify(custom));

// reading & learning blocks
store.getState().setMode("reading");
check("reading block is 30 minutes", store.getState().remaining === 30 * 60, String(store.getState().remaining));
store.getState().setMode("learning");
check("learning block is 45 minutes", store.getState().remaining === 45 * 60, String(store.getState().remaining));

// stopwatch counts up
store.getState().setMode("stopwatch");
store.getState().start();
store.getState().tick();
store.getState().tick();
check("stopwatch ticks upward", store.getState().elapsed === 2, String(store.getState().elapsed));
check("stopwatch has no countdown", store.getState().endsAt === null);

// pause math with drift-free endsAt
store.getState().setMode("focus");
store.getState().setPreset("25/5");
store.getState().start();
store.setState({ endsAt: Date.now() + 90 * 1000 });
store.getState().pause();
check("pause derives remaining from endsAt", Math.abs(store.getState().remaining - 90) <= 1, String(store.getState().remaining));

check("presets exposed", Object.keys(POMODORO_PRESETS).length === 3);

if (failures.length) {
  console.error("Timer failures:");
  failures.forEach((failure) => console.error(" -", failure));
  process.exit(1);
}
console.log("Timer state machine: all checks passed");
process.exit(0);
