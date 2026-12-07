import { useEffect, useMemo } from "react";
import * as THREE from "three";

type Tone = "plain" | "ok" | "now" | "port" | "bad";
const TONES: Record<Tone, { bg: string; fg: string; border: string }> = {
  plain: { bg: "#ffffff", fg: "#1b2333", border: "#dfe2e8" },
  ok: { bg: "#ffffff", fg: "#12805c", border: "#bde3cf" },
  now: { bg: "#ffffff", fg: "#c43d0c", border: "#f2541b" },
  port: { bg: "#1b2333", fg: "#ffffff", border: "#1b2333" },
  bad: { bg: "#fff4f2", fg: "#d92d20", border: "#f4a8a0" },
};

/** A text label drawn into a WebGL sprite (no DOM nodes inside the canvas). */
export function Label3D({ text, position, tone = "plain", size = 0.32, opacity = 1 }: { text: string; position: [number, number, number]; tone?: Tone; size?: number; opacity?: number }) {
  const { tex, aspect } = useMemo(() => {
    const t = TONES[tone];
    const px = 44, padX = 22, h = 76;
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    ctx.font = `600 ${px}px Inter, system-ui, sans-serif`;
    const w = Math.ceil(ctx.measureText(text).width) + padX * 2;
    c.width = w + 8; c.height = h + 8;
    const g = c.getContext("2d")!;
    g.font = `600 ${px}px Inter, system-ui, sans-serif`;
    g.fillStyle = t.bg; g.strokeStyle = t.border; g.lineWidth = 3;
    g.beginPath(); g.roundRect(4, 4, w, h, 16); g.fill(); g.stroke();
    g.fillStyle = t.fg; g.textBaseline = "middle"; g.textAlign = "center";
    g.fillText(text, 4 + w / 2, 4 + h / 2 + 2);
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    return { tex: tx, aspect: c.width / c.height };
  }, [text, tone]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <sprite position={position} scale={[size * aspect, size, 1]} renderOrder={10}>
      <spriteMaterial map={tex} transparent opacity={opacity} depthTest={false} depthWrite={false} />
    </sprite>
  );
}
