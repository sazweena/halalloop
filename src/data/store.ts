import { useSyncExternalStore } from "react";
import { sha256 } from "../lib/sha256";
import { OpError } from "./ops";
import { buildSeed, upcomingThursday } from "./seed";

/** Every device seeded in the same week gets identical sample records (same fingerprints),
 *  so a trip-record link shared from one phone checks out on another. Anchor = last Thursday 08:30. */
function seedNow() {
  return upcomingThursday(Date.now()) - 7 * 86_400_000 + 3_600_000;
}
import type { State, User } from "./types";

// Storage adapter. Today it keeps the data in this browser (works offline at a
// pitch venue). Going live means replacing load/save with calls to a cloud
// database; every screen talks to the data only through `run` and `useData`.
const KEY = "halalloop:data:v4";
const SESSION = "halalloop:session";

let state: State = load();
const listeners = new Set<() => void>();

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      if (parsed.version === 1) return parsed;
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return buildSeed(seedNow());
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: keep working in memory */
  }
  listeners.forEach((l) => l());
}

export function useData(): State {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  );
}

export const getState = () => state;

/** Apply a change. Returns { ok, value } or { ok: false, error } for a friendly message. */
export function run<T>(fn: (draft: State) => T): { ok: true; value: T } | { ok: false; error: string } {
  const draft = structuredClone(state);
  try {
    const value = fn(draft);
    state = draft;
    save();
    return { ok: true, value };
  } catch (e) {
    if (e instanceof OpError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export function resetDemo() {
  state = buildSeed(seedNow());
  save();
}

// Other tabs on the same device stay in sync (e.g. admin laptop + phone view in two tabs).
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY && e.newValue) {
      state = JSON.parse(e.newValue) as State;
      listeners.forEach((l) => l());
    }
  });
}

// ---------- demo authentication ----------
export function login(email: string, password: string): User | null {
  const u = state.users.find((x) => x.email === email.trim().toLowerCase());
  if (!u || u.pass !== sha256(password)) return null;
  sessionStorage.setItem(SESSION, u.id);
  sessionListeners.forEach((l) => l());
  return u;
}

/** One-click demo sign-in for a role (used by the landing page and the view switch). */
export function demoLogin(role: "sme" | "admin" | "driver" | "port"): User | null {
  const email = { sme: "aida@halalloop.demo", admin: "ops@halalloop.demo", driver: "hafiz@halalloop.demo", port: "aisyah@halalloop.demo" }[role];
  const u = state.users.find((x) => x.email === email);
  if (!u) return null;
  sessionStorage.setItem(SESSION, u.id);
  sessionListeners.forEach((l) => l());
  return u;
}

export function logout() {
  sessionStorage.removeItem(SESSION);
  sessionListeners.forEach((l) => l());
}

const sessionListeners = new Set<() => void>();
export function useUser(): User | null {
  const id = useSyncExternalStore(
    (l) => (sessionListeners.add(l), () => sessionListeners.delete(l)),
    () => sessionStorage.getItem(SESSION),
  );
  const s = useData();
  return s.users.find((u) => u.id === id) ?? null;
}
