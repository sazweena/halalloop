import { Component, lazy, Suspense, useMemo, type ReactNode } from "react";
import type { LoadSlot } from "./LoadScene";
import type { RouteProps } from "./RouteScene";

// After a redeploy an open tab may ask for an old 3D file that no longer exists: reload once to get the new one.
const reloadOnce = (e: unknown): never => {
  if (!sessionStorage.getItem("hl:reloaded")) { sessionStorage.setItem("hl:reloaded", "1"); location.reload(); }
  throw e;
};
const RouteScene = lazy(() => import("./RouteScene").catch(reloadOnce));
const LoadScene = lazy(() => import("./LoadScene").catch(reloadOnce));

export function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

/** If WebGL crashes for any reason, show the 2D fallback instead of a blank box. */
class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? this.props.fallback : this.props.children; }
}

function Stage({ height, fallback, children, hud }: { height: number; fallback: ReactNode; children: ReactNode; hud?: ReactNode }) {
  const ok = useMemo(hasWebGL, []);
  return (
    <div className="stage" style={{ height }}>
      {ok ? (
        <Guard fallback={fallback}>
          <Suspense fallback={<div className="loading">Loading 3D view…</div>}>{children}</Suspense>
        </Guard>
      ) : fallback}
      {hud}
    </div>
  );
}

/** 3D live tracking of one lorry run (factories → Penang Port). */
export function RouteView(props: RouteProps & { height?: number; hud?: ReactNode }) {
  const { height = 380, hud, ...rest } = props;
  return (
    <Stage height={height} hud={hud} fallback={<RouteFallback {...rest} />}>
      <RouteScene {...rest} />
    </Stage>
  );
}

/** 3D cut-away of the lorry showing who has which of the 14 pallet spaces. */
export function LoadView({ slots, height = 300, hud, spin = false }: { slots: LoadSlot[]; height?: number; hud?: ReactNode; spin?: boolean }) {
  return (
    <Stage height={height} hud={hud} fallback={<LoadFallback slots={slots} />}>
      <LoadScene slots={slots} spin={spin} />
    </Stage>
  );
}

// ---------- 2D fallbacks (no WebGL) ----------
function RouteFallback({ stops, phase, stopIndex }: RouteProps) {
  const pts = [...stops.map((s) => s.name), "Penang Port"];
  const at = phase === "arrived" ? pts.length - 1 : phase === "transit" ? pts.length - 1.5 : phase === "loading" ? stopIndex : -1;
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: 24 }}>
      <div className="row" style={{ width: "100%", gap: 0 }}>
        {pts.map((p, i) => (
          <div key={p + i} className="grow" style={{ textAlign: "center", position: "relative" }}>
            {i < pts.length - 1 && <div style={{ position: "absolute", top: 14, left: "50%", width: "100%", height: 4, background: i < at ? "var(--orange)" : "#d9dce2" }} />}
            <div style={{ position: "relative", width: 32, height: 32, margin: "0 auto", borderRadius: "50%", background: i <= at ? "var(--orange)" : "#fff", border: "2px solid var(--orange)" }} />
            <div className="tiny" style={{ marginTop: 6, fontWeight: 600 }}>{p}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LoadFallback({ slots }: { slots: LoadSlot[] }) {
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 34px)", gap: 6, padding: 10, border: "2px solid #c9ccd3", borderRadius: 10, background: "#fff" }}>
        {Array.from({ length: 14 }, (_, i) => slots[i]).map((s, i) => (
          <div key={i} title={s?.label} style={{ width: 34, height: 34, borderRadius: 6, background: s ? s.color : "transparent", border: s ? "none" : "1.5px dashed #c9ccd3", outline: s?.mine ? "2px solid var(--ink)" : undefined }} />
        ))}
      </div>
    </div>
  );
}
