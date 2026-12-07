import QRCode from "qrcode";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Anchor, BadgeCheck, Ban, Banknote, Camera, CheckCircle2, CreditCard, Lock, Package, PenLine, ShieldCheck, Sparkles, Tag, Truck, Route, XCircle } from "lucide-react";
import { EVENT_LABEL, type EventType, type LedgerEvent } from "../lib/ledger";

export const EVENT_LUCIDE: Record<EventType, LucideIcon> = {
  cert_checked: ShieldCheck, booked: Package, paid: CreditCard, seals_issued: Tag, lorry_assigned: Truck,
  clean_check: Sparkles, seal_pickup: Camera, seal_rejected: Ban, door_locked: Lock, departed: Route,
  door_alert: AlertTriangle, arrived: Anchor, seal_intact: CheckCircle2, seal_broken: XCircle, delivered: PenLine, payout: Banknote,
};
export { BadgeCheck };
import { LORRY_CAPACITY } from "../lib/pricing";
import { fmtTime } from "../data/ops";
import { logout, run, useUser } from "../data/store";
import type { State } from "../data/types";

// ---------- toast ----------
type Toast = { text: string; kind: "ok" | "bad" | ""; link?: [string, string] } | null;
type ShowToast = (text: string, kind?: "ok" | "bad" | "", link?: [label: string, hash: string]) => void;
const ToastCtx = createContext<ShowToast>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<Toast>(null);
  const timer = useRef<number>(0);
  const show = useCallback<ShowToast>((text, kind = "", link) => {
    setT({ text, kind, link });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setT(null), link ? 6000 : 3600);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && <div className={`toast ${t.kind}`} role="status">{t.kind === "ok" ? <CheckCircle2 size={18} /> : t.kind === "bad" ? <AlertTriangle size={18} /> : null}<span>{t.text}</span>{t.link && <a href={`#${t.link[1]}`} onClick={() => setT(null)}>{t.link[0]} →</a>}</div>}
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Run a data change and show its result as a toast. Returns true on success. */
export function useAct() {
  const toast = useToast();
  return <T,>(fn: (s: State) => T, okText?: string | ((v: T) => string), link?: [string, string]) => {
    const r = run(fn);
    if (!r.ok) toast(r.error, "bad");
    else if (okText) toast(typeof okText === "function" ? okText(r.value) : okText, "ok", link);
    return r.ok ? { value: r.value } : null;
  };
}

// ---------- small pieces ----------
export const Pill = ({ kind = "", children }: { kind?: string; children: ReactNode }) => <span className={`pill ${kind}`}>{children}</span>;

export function Stat({ v, l, color, icon: Icon }: { v: ReactNode; l: string; color?: string; icon?: LucideIcon }) {
  return (
    <div className="card stat">
      {Icon && <div className="ic"><Icon size={17} /></div>}
      <div className="v" style={{ color }}>{v}</div>
      <div className="l">{l}</div>
    </div>
  );
}

export function FillBar({ others, mine = 0 }: { others: number; mine?: number }) {
  return (
    <div>
      <div className="fill" role="img" aria-label={`${others + mine} of ${LORRY_CAPACITY} pallets`}>
        <i style={{ width: `${(others / LORRY_CAPACITY) * 100}%`, background: "#5b6170" }} />
        <i style={{ width: `${(mine / LORRY_CAPACITY) * 100}%`, background: "var(--orange)" }} />
      </div>
      <div className="row between tiny muted" style={{ marginTop: 4 }}>
        <span>{mine ? `Others ${others} · Yours ${mine}` : `${others} booked`}</span>
        <span><b>{others + mine}</b>/{LORRY_CAPACITY} pallets · {Math.round(((others + mine) / LORRY_CAPACITY) * 100)}% full</span>
      </div>
    </div>
  );
}

export function Timeline({ events, badIndex = -1 }: { events: (LedgerEvent & { ok?: boolean })[]; badIndex?: number }) {
  return (
    <div className="tl">
      {events.map((e, i) => {
        const bad = e.ok === false || (badIndex >= 0 && i >= badIndex) || e.t === "seal_rejected" || e.t === "seal_broken" || e.t === "door_alert";
        const Ic = EVENT_LUCIDE[e.t] ?? CheckCircle2;
        return (
          <div className="tl-i" key={i}>
            <div className={`tl-dot ${bad ? "bad" : ""}`}><Ic size={16} /></div>
            <div>
              <b>{EVENT_LABEL[e.t]}</b>
              <div className="small">{e.d}</div>
              <div className="tiny muted">
                {fmtTime(e.ts)} · {e.by} · <span className="mono" title="Fingerprint of this step">#{e.hash.slice(0, 8)}</span>
                {e.ok === false && <span style={{ color: "var(--red)", fontWeight: 700 }}>{i === 0 || events[i - 1].ok !== false ? " · edited after recording" : " · link broken by the earlier edit"}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function QR({ value, size = 180 }: { value: string; size?: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: size * 2, errorCorrectionLevel: "L", color: { dark: "#1b1b1f" } }).then(setSrc, () => setSrc(""));
  }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt="QR code" /> : <div style={{ width: size, height: size }} />;
}

export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="row between">
          <h2>{title}</h2>
          <button className="iconbtn" aria-label="Close" onClick={onClose}><XCircle size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Camera QR scanner with a typed fallback. Calls onCode for every code read. */
export function Scanner({ onCode, onClose, title = "Scan a seal" }: { onCode: (code: string) => void; onClose: () => void; title?: string }) {
  const [err, setErr] = useState("");
  const [typed, setTyped] = useState("");
  const last = useRef({ code: "", at: 0 });
  useEffect(() => {
    let stop: (() => Promise<void>) | null = null;
    let cancelled = false;
    import("html5-qrcode").then(({ Html5Qrcode }) => {
      if (cancelled) return;
      const qr = new Html5Qrcode("qr-reader");
      qr.start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, (text) => {
        const now = Date.now();
        if (text === last.current.code && now - last.current.at < 2500) return;
        last.current = { code: text, at: now };
        onCode(text);
      }, () => {})
        .then(() => (stop = () => qr.stop()))
        .catch(() => setErr("Camera not available here. Type the seal number below instead."));
    });
    return () => {
      cancelled = true;
      stop?.().catch(() => {});
    };
  }, [onCode]);
  return (
    <Modal onClose={onClose} title={title}>
      <div id="qr-reader" style={{ width: "100%", minHeight: err ? 0 : 240, borderRadius: 12, overflow: "hidden", background: "#111" }} />
      {err && <div className="demo-note">{err}</div>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) { onCode(typed); setTyped(""); } }}>
        <input className="input mono" placeholder="Or type e.g. HL-4105" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Seal number" />
        <button className="btn sm">Enter</button>
      </form>
    </Modal>
  );
}

export function SignaturePad({ onChange }: { onChange: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  useEffect(() => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    c.width = r.width * 2;
    c.height = r.height * 2;
    const ctx = c.getContext("2d")!;
    ctx.scale(2, 2);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1e2a44";
  }, []);
  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <canvas
        ref={ref}
        className="sigpad"
        aria-label="Signature box"
        onPointerDown={(e) => { drawing.current = true; const ctx = ref.current!.getContext("2d")!; ctx.beginPath(); ctx.moveTo(...pos(e)); }}
        onPointerMove={(e) => { if (!drawing.current) return; const ctx = ref.current!.getContext("2d")!; ctx.lineTo(...pos(e)); ctx.stroke(); }}
        onPointerUp={() => { drawing.current = false; onChange(ref.current!.toDataURL("image/png")); }}
        onPointerLeave={() => { if (drawing.current) { drawing.current = false; onChange(ref.current!.toDataURL("image/png")); } }}
      />
      <button type="button" className="linkbtn small" style={{ justifySelf: "start" }} onClick={() => { const c = ref.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); onChange(""); }}>Clear signature</button>
    </div>
  );
}

/** Shrink a camera photo so it fits in browser storage. */
export function readPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 480 / img.width);
      const c = document.createElement("canvas");
      c.width = img.width * scale;
      c.height = img.height * scale;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.7));
      URL.revokeObjectURL(img.src);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** A plain picture of an empty lorry for laptops with no camera. */
export function samplePhoto() {
  const c = document.createElement("canvas");
  c.width = 480; c.height = 270;
  const g = c.getContext("2d")!;
  g.fillStyle = "#d9dde3"; g.fillRect(0, 0, 480, 270);
  g.fillStyle = "#f4f5f7"; g.fillRect(60, 40, 360, 190);
  g.strokeStyle = "#9aa3ad"; g.lineWidth = 4; g.strokeRect(60, 40, 360, 190);
  g.fillStyle = "#1e8e4e"; g.font = "bold 22px sans-serif"; g.fillText("Empty & clean ✓", 150, 145);
  g.fillStyle = "#555"; g.font = "14px sans-serif"; g.fillText(new Date().toLocaleString("en-MY"), 70, 255);
  return c.toDataURL("image/jpeg", 0.7);
}

// ---------- shells ----------
export function MobileShell({ tabs, children, roleLabel }: { tabs: { to: string; icon: string; label: string }[]; children: ReactNode; roleLabel: string }) {
  const user = useUser();
  const nav = useNavigate();
  return (
    <>
      <header className="topbar">
        <img src="./logo.png" alt="" className="logo" />
        <div>
          <b style={{ display: "block", lineHeight: 1.1 }}>HalalLoop</b>
          <span className="tiny" style={{ opacity: 0.8 }}>{roleLabel}</span>
        </div>
        <div className="who">{user?.name}</div>
        <button className="out" onClick={() => { logout(); nav("/login"); }}>Log out</button>
      </header>
      <main className="mobile">{children}</main>
      <nav className="tabs">
        <div className="tabs-in">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end>
              <span aria-hidden>{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}

export const Empty = ({ children, icon: Icon = Package }: { children: ReactNode; icon?: LucideIcon }) => (
  <div className="card muted" style={{ textAlign: "center", padding: 36, display: "grid", justifyItems: "center", gap: 10 }}>
    <div className="stat"><div className="ic" style={{ width: 44, height: 44 }}><Icon size={22} /></div></div>
    <div>{children}</div>
  </div>
);

/** Horizontal stepper used inside flows (booking, trip). */
export function Stepper({ steps, at }: { steps: string[]; at: number }) {
  return (
    <div className="stepper" aria-label={`Step ${at + 1} of ${steps.length}`}>
      {steps.map((t, i) => (
        <div key={t} style={{ display: "contents" }}>
          <div className={`s ${i < at ? "done" : i === at ? "now" : ""}`}><i>{i < at ? "✓" : i + 1}</i><span>{t}</span></div>
          {i < steps.length - 1 && <div className={`bar ${i < at ? "done" : ""}`} />}
        </div>
      ))}
    </div>
  );
}
