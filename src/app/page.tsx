'use client';

import { BarChart3, Flame, LayoutDashboard, Target } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

type MealType = "breakfast" | "lunch" | "dinner" | "snack";

type Entry = {
  id: string;
  name: string;
  mealType: MealType;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  time: string;
  date: string; // YYYY-MM-DD
  notes?: string;
};

type TrackerState = {
  entries: Entry[];
  calorieTarget: number;
};

const STORAGE_KEY = "calorie-tracker-state-v1";
const DEFAULT_TARGET = 2200;

const mealOptions: { value: MealType; label: string }[] = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "snack", label: "Snack" },
];

const formatIsoDate = (date: Date) => date.toISOString().split("T")[0];

const formatDisplayDate = (iso: string) => {
  const date = new Date(iso + "T00:00");
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
};

const formatTime = (time: string) => {
  if (!time) return "";
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hour);
  date.setMinutes(minute);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

export default function Home() {
  const [state, setState] = useState<TrackerState>(() => {
    if (typeof window === "undefined") {
      return {
        entries: [],
        calorieTarget: DEFAULT_TARGET,
      };
    }
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as TrackerState;
        return {
          entries: Array.isArray(parsed.entries) ? parsed.entries : [],
          calorieTarget:
            typeof parsed.calorieTarget === "number"
              ? parsed.calorieTarget
              : DEFAULT_TARGET,
        };
      } catch {
        return {
          entries: [],
          calorieTarget: DEFAULT_TARGET,
        };
      }
    }
    return {
      entries: [],
      calorieTarget: DEFAULT_TARGET,
    };
  });
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatIsoDate(new Date())
  );
  const [form, setForm] = useState({
    name: "",
    mealType: "breakfast" as MealType,
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
    time: new Date().toISOString().slice(11, 16),
    notes: "",
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const entriesForDay = useMemo(() => {
    return state.entries
      .filter((entry) => entry.date === selectedDate)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [state.entries, selectedDate]);

  const totals = useMemo(() => {
    return entriesForDay.reduce(
      (acc, entry) => {
        acc.calories += entry.calories;
        acc.protein += entry.protein;
        acc.carbs += entry.carbs;
        acc.fat += entry.fat;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [entriesForDay]);

  const weeklyTrend = useMemo(() => {
    const days = [];
    const today = new Date(selectedDate + "T00:00");
    let max = 0;
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const iso = formatIsoDate(date);
      const total = state.entries
        .filter((entry) => entry.date === iso)
        .reduce((sum, entry) => sum + entry.calories, 0);
      max = Math.max(max, total);
      days.push({
        iso,
        label: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(
          date
        ),
        total,
        isSelected: iso === selectedDate,
      });
    }
    const average =
      days.reduce((sum, current) => sum + current.total, 0) / days.length;
    return { days, max: Math.max(max, 1), average };
  }, [state.entries, selectedDate]);

  const streak = useMemo(() => {
    const sorted = [...state.entries]
      .map((entry) => entry.date)
      .filter((value, index, array) => array.indexOf(value) === index)
      .sort((a, b) => (a > b ? -1 : 1));
    let count = 0;
    const current = new Date();
    for (const iso of sorted) {
      const expected = formatIsoDate(current);
      if (iso === expected) {
        count += 1;
        current.setDate(current.getDate() - 1);
      } else if (new Date(iso + "T00:00") < current) {
        break;
      }
    }
    return count;
  }, [state.entries]);

  const handleInputChange = useCallback(
    (field: keyof typeof form, value: string) => {
      setForm((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const handleAddEntry = useCallback(() => {
    if (!form.name.trim()) {
      setFeedback("Add a description so you remember what you ate.");
      return;
    }
    const calories = Number(form.calories);
    if (Number.isNaN(calories) || calories <= 0) {
      setFeedback("Calories must be a positive number.");
      return;
    }
    const protein = Number(form.protein || 0);
    const carbs = Number(form.carbs || 0);
    const fat = Number(form.fat || 0);
    const newEntry: Entry = {
      id: crypto.randomUUID(),
      name: form.name.trim(),
      mealType: form.mealType,
      calories: Math.round(calories),
      protein: Math.max(0, Math.round(protein)),
      carbs: Math.max(0, Math.round(carbs)),
      fat: Math.max(0, Math.round(fat)),
      time: form.time || new Date().toISOString().slice(11, 16),
      date: selectedDate,
      notes: form.notes.trim() || undefined,
    };
    setState((prev) => ({
      ...prev,
      entries: [...prev.entries, newEntry],
    }));
    setForm((prev) => ({
      ...prev,
      name: "",
      calories: "",
      protein: "",
      carbs: "",
      fat: "",
      notes: "",
    }));
    setFeedback("Entry logged!");
    window.setTimeout(() => setFeedback(null), 2500);
  }, [form, selectedDate]);

  const handleDeleteEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((entry) => entry.id !== id),
    }));
  }, []);

  const handleTargetChange = useCallback((value: number) => {
    setState((prev) => ({
      ...prev,
      calorieTarget: Math.max(1000, Math.min(6000, Math.round(value))),
    }));
  }, []);

  const remainingCalories = Math.max(state.calorieTarget - totals.calories, 0);
  const progress =
    state.calorieTarget > 0
      ? Math.min((totals.calories / state.calorieTarget) * 100, 100)
      : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-black text-slate-50">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-16 pt-20 sm:px-6 md:px-10">
        <header className="flex flex-col gap-6 rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-slate-900/30 backdrop-blur">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-300/90">
                <LayoutDashboard className="size-4" />
                Daily Dashboard
              </div>
              <h1 className="mt-2 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Calorie Compass
              </h1>
              <p className="mt-3 max-w-xl text-base text-slate-200/80">
                Log meals in seconds, watch your macros, and stay on target with
                crystal clear insights tailored for your goals.
              </p>
            </div>
            <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/40 p-4">
              <label className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-300/70">
                Track Date
              </label>
              <input
                aria-label="Selected date"
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm font-medium text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
              />
              <span className="text-sm font-medium text-slate-200/80">
                {formatDisplayDate(selectedDate)}
              </span>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-300/70">
                  Calories
                </span>
                <Flame className="size-4 text-emerald-400" />
              </div>
              <p className="mt-4 text-3xl font-semibold text-white">
                {totals.calories.toLocaleString()}
              </p>
              <p className="text-sm text-slate-300/70">
                {remainingCalories > 0
                  ? `${remainingCalories.toLocaleString()} kcal remaining`
                  : "Target reached 🎉"}
              </p>
              <div className="mt-4 h-2 rounded-full bg-white/10">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-300/70">
                  Macro Snapshot
                </span>
                <BarChart3 className="size-4 text-sky-400" />
              </div>
              <dl className="mt-4 space-y-1 text-sm text-slate-300">
                <div className="flex justify-between">
                  <dt className="font-medium text-slate-100/90">Protein</dt>
                  <dd>{totals.protein} g</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="font-medium text-slate-100/90">Carbs</dt>
                  <dd>{totals.carbs} g</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="font-medium text-slate-100/90">Fat</dt>
                  <dd>{totals.fat} g</dd>
                </div>
              </dl>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/40 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-300/70">
                  Consistency
                </span>
                <Target className="size-4 text-purple-400" />
              </div>
              <p className="mt-4 text-3xl font-semibold text-white">
                {weeklyTrend.average.toFixed(0)}
              </p>
              <p className="text-sm text-slate-300/70">
                Avg calories over last 7 days
              </p>
              <p className="mt-2 text-sm font-medium text-emerald-300/80">
                {streak > 0
                  ? `Tracking streak: ${streak} day${streak > 1 ? "s" : ""}`
                  : "Log today to start a streak"}
              </p>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.15fr,0.85fr]">
          <section className="flex flex-col gap-5 rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur">
            <header className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-white">
                  Log a Meal
                </h2>
                <p className="text-sm text-slate-300/70">
                  Capture what you ate along with calories and macros.
                </p>
              </div>
              <div className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-300/80">
                Quick Add
              </div>
            </header>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
                  Meal Name
                </label>
                <input
                  placeholder="Grilled chicken bowl"
                  value={form.name}
                  onChange={(event) =>
                    handleInputChange("name", event.target.value)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
                  Meal Type
                </label>
                <select
                  value={form.mealType}
                  onChange={(event) =>
                    handleInputChange(
                      "mealType",
                      event.target.value as MealType
                    )
                  }
                  className="w-full appearance-none rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm font-medium text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                >
                  {mealOptions.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                      className="bg-slate-900 text-white"
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
                  Calories
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  placeholder="e.g. 540"
                  value={form.calories}
                  onChange={(event) =>
                    handleInputChange("calories", event.target.value)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
                  Time
                </label>
                <input
                  type="time"
                  value={form.time}
                  onChange={(event) =>
                    handleInputChange("time", event.target.value)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
                  Notes
                </label>
                <input
                  placeholder="Optional"
                  value={form.notes}
                  onChange={(event) =>
                    handleInputChange("notes", event.target.value)
                  }
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <MacroInput
                label="Protein"
                suffix="g"
                value={form.protein}
                onChange={(value) => handleInputChange("protein", value)}
              />
              <MacroInput
                label="Carbs"
                suffix="g"
                value={form.carbs}
                onChange={(value) => handleInputChange("carbs", value)}
              />
              <MacroInput
                label="Fat"
                suffix="g"
                value={form.fat}
                onChange={(value) => handleInputChange("fat", value)}
              />
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-slate-300/80">
                Quick tip: logging macros helps dial-in your nutrition
                breakdown.
              </div>
              <button
                type="button"
                onClick={handleAddEntry}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 px-6 py-2 text-sm font-semibold text-slate-950 transition hover:shadow-lg hover:shadow-emerald-500/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70"
              >
                Log entry
              </button>
            </div>
            {feedback && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-sm font-medium text-emerald-200">
                {feedback}
              </div>
            )}

            <div className="space-y-4 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white">
                  Today&apos;s entries
                </h3>
                <span className="text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
                  {entriesForDay.length} logged
                </span>
              </div>
              {entriesForDay.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/20 bg-black/20 px-6 py-10 text-center text-sm text-slate-300/70">
                  Nothing logged yet. Add your first meal to see insights.
                </div>
              ) : (
                <ul className="space-y-3">
                  {entriesForDay.map((entry) => (
                    <li
                      key={entry.id}
                      className="group flex items-start gap-4 rounded-2xl border border-white/10 bg-black/30 px-4 py-4 transition hover:border-emerald-400/60 hover:bg-black/50"
                    >
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-200">
                        {entry.mealType.slice(0, 2)}
                      </div>
                      <div className="flex w-full flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h4 className="text-base font-semibold text-white">
                            {entry.name}
                          </h4>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium uppercase tracking-[0.2em] text-slate-200/70">
                            {entry.calories} kcal
                          </span>
                          <span className="text-xs text-slate-400/80">
                            {formatTime(entry.time)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-200/80">
                          <span>Protein: {entry.protein} g</span>
                          <span>Carbs: {entry.carbs} g</span>
                          <span>Fat: {entry.fat} g</span>
                          {entry.notes ? (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] uppercase tracking-[0.2em] text-slate-300/70">
                              {entry.notes}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete entry"
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="rounded-full border border-transparent p-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 transition hover:border-red-400/70 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-400/50"
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <aside className="flex flex-col gap-6">
            <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-black/70 via-slate-950 to-slate-900 p-6 shadow-2xl shadow-slate-900/30 backdrop-blur">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">
                  Daily Target
                </h2>
                <div className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-300/70">
                  Goal Setting
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-300/80">
                Dial in how many calories you want to hit each day. We keep your
                goal synced across sessions.
              </p>
              <div className="mt-6 flex items-end justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
                    Target
                  </p>
                  <p className="mt-1 text-3xl font-semibold text-emerald-300">
                    {state.calorieTarget.toLocaleString()} kcal
                  </p>
                </div>
                <p className="text-sm text-slate-300/70">
                  Remaining today: {remainingCalories.toLocaleString()} kcal
                </p>
              </div>
              <input
                type="range"
                min={1200}
                max={4500}
                step={50}
                value={state.calorieTarget}
                onChange={(event) =>
                  handleTargetChange(Number(event.target.value))
                }
                className="mt-6 w-full accent-emerald-400"
              />
              <div className="mt-4 flex items-center gap-2">
                <input
                  type="number"
                  min={1000}
                  max={6000}
                  step={50}
                  value={state.calorieTarget}
                  onChange={(event) =>
                    handleTargetChange(Number(event.target.value))
                  }
                  className="w-28 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40"
                />
                <span className="text-xs text-slate-300/70">
                  Adjust manually if you prefer precision.
                </span>
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl shadow-slate-900/20 backdrop-blur">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">
                  Weekly Trajectory
                </h2>
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-300/70">
                  Last 7 Days
                </span>
              </div>
              <div className="mt-6 flex gap-3">
                {weeklyTrend.days.map((day) => {
                  const height = Math.round((day.total / weeklyTrend.max) * 100);
                  return (
                    <div
                      key={day.iso}
                      className="flex flex-1 flex-col items-center gap-3"
                    >
                      <div className="flex h-40 w-full items-end rounded-2xl bg-white/5 p-1">
                        <div
                          className={`w-full rounded-xl bg-gradient-to-t ${
                            day.isSelected
                              ? "from-emerald-400 via-teal-400 to-sky-400"
                              : "from-slate-500 via-slate-400 to-slate-200"
                          } transition-all`}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <div className="flex flex-col items-center text-xs">
                        <span
                          className={`font-semibold ${
                            day.isSelected
                              ? "text-emerald-300"
                              : "text-slate-200/80"
                          }`}
                        >
                          {day.label}
                        </span>
                        <span className="text-slate-400/70">
                          {day.total.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-6 rounded-2xl border border-white/5 bg-black/40 px-4 py-3 text-sm text-slate-300/80">
                Keep daily calories within{" "}
                <span className="font-semibold text-emerald-300">
                  ±10% of your target
                </span>{" "}
                to maximize results. Your average is{" "}
                <span className="font-semibold text-white">
                  {weeklyTrend.average.toFixed(0)} kcal
                </span>
                .
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

type MacroInputProps = {
  label: string;
  suffix: string;
  value: string;
  onChange: (value: string) => void;
};

function MacroInput({ label, suffix, value, onChange }: MacroInputProps) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-medium uppercase tracking-[0.3em] text-slate-400">
        {label}
      </label>
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white focus-within:border-emerald-400 focus-within:ring-2 focus-within:ring-emerald-400/40">
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full bg-transparent text-sm text-white outline-none"
          placeholder="0"
        />
        <span className="text-xs uppercase tracking-[0.3em] text-slate-400">
          {suffix}
        </span>
      </div>
    </div>
  );
}
