"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "@/components/LanguageProvider";

type Mode = "idle" | "blog" | "portfolio" | "relay" | "cv";

const TITLE_LETTERS = [
  { ch: "T", burst: "#e04826", rest: "#c93d1e" },
  { ch: "o", burst: "#d4841c", rest: "#161615" },
  { ch: "n", burst: "#1b7a50", rest: "#161615" },
  { ch: "k", burst: "#21628f", rest: "#1f5f8b" },
  { ch: "i", burst: "#b3395b", rest: "#161615" },
  { ch: "c", burst: "#1b7a50", rest: "#161615" },
] as const;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const PARTICLE_COUNT = 72;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

type Particle3D = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  accent: boolean;
  size: number;
};

function targetPosition(index: number, total: number, mode: Mode, time: number): [number, number, number] {
  const u = index / total;

  if (mode === "blog") {
    // Fibonacci 3D geodesic constellation sphere
    const y = 1 - (index / Math.max(total - 1, 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = GOLDEN_ANGLE * index;
    const r = 132;
    return [Math.cos(theta) * radiusAtY * r, y * r, Math.sin(theta) * radiusAtY * r];
  }

  if (mode === "portfolio") {
    // 4x4x4 architectural cube lattice + inner core
    if (index < 64) {
      const ix = index % 4;
      const iy = Math.floor(index / 4) % 4;
      const iz = Math.floor(index / 16) % 4;
      const step = 58;
      return [(ix - 1.5) * step, (iy - 1.5) * step, (iz - 1.5) * step];
    }
    const c = index - 64;
    const s = 29;
    return [((c & 1) ? 1 : -1) * s, ((c & 2) ? 1 : -1) * s, ((c & 4) ? 1 : -1) * s];
  }

  if (mode === "relay") {
    // 3D double-helix gateway conduit wave
    const strand = index % 2 === 0 ? 1 : -1;
    const idx = Math.floor(index / 2);
    const half = Math.floor(total / 2);
    const t = (idx / Math.max(half - 1, 1)) * 2 - 1;
    const phase = t * Math.PI * 2.4 + time * 1.9;
    const amp = 66;
    return [t * 155, Math.sin(phase) * amp * strand, Math.cos(phase) * amp * strand];
  }

  if (mode === "cv") {
    // Three counter-rotating precision chronometer rings
    const ring = index % 3;
    const inRing = Math.floor(index / 3);
    const perRing = Math.ceil(total / 3);
    const dir = ring === 1 ? -1 : 1;
    const angle = (inRing / perRing) * Math.PI * 2 + time * 0.25 * dir;
    const radii = [54, 102, 146];
    const r = radii[ring];
    return [Math.cos(angle) * r, Math.sin(angle) * r, (ring - 1) * 18];
  }

  // Idle: Torus-knot harmonic orbital sculpture
  const p = 2;
  const q = 3;
  const angle = u * Math.PI * 2;
  const r = 96 + 38 * Math.cos(q * angle + time * 0.35);
  return [
    r * Math.cos(p * angle),
    r * Math.sin(p * angle),
    56 * Math.sin(q * angle + time * 0.35),
  ];
}

export function HomeHero({
  noteCount,
  totalStars,
  relayReachable,
}: {
  noteCount: number;
  totalStars: number;
  relayReachable: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const { locale, t } = useLanguage();
  const english = locale === "en";
  const [hoveredId, setHoveredId] = useState<Exclude<Mode, "idle"> | null>(null);

  const items: Array<{
    id: Exclude<Mode, "idle">;
    num: string;
    href: string;
    label: string;
    meta: string;
    liveDot?: boolean;
  }> = [
    {
      id: "blog",
      num: "01",
      href: "/blog",
      label: t("home.knowledge"),
      meta: `${noteCount}`,
    },
    {
      id: "portfolio",
      num: "02",
      href: "/portfolio",
      label: t("home.projects"),
      meta: `★ ${totalStars}`,
    },
    {
      id: "relay",
      num: "03",
      href: "/api-relay",
      label: t("home.relay"),
      meta: relayReachable ? t("home.online") : "—",
      liveDot: true,
    },
    {
      id: "cv",
      num: "04",
      href: "/cv",
      label: t("home.cv"),
      meta: "PDF",
    },
  ];

  return (
    <section className="minimal-home" aria-label={t("home.landing")}>
      <div className="minimal-home-grid">
        <div className="minimal-home-copy">
          <h1 className="minimal-title" aria-label="Tonkic">
            {TITLE_LETTERS.map((item, idx) => (
              <span className="minimal-char-mask" key={`${item.ch}-${idx}`} aria-hidden="true">
                <motion.span
                  className="minimal-char"
                  style={{ color: item.rest }}
                  initial={reduceMotion ? false : { y: "112%", color: item.burst }}
                  animate={{
                    y: "0%",
                    color: reduceMotion ? item.rest : [item.burst, item.burst, item.rest],
                  }}
                  whileHover={
                    reduceMotion
                      ? undefined
                      : {
                          y: -6,
                          color: item.burst,
                          transition: { type: "spring", bounce: 0.35, duration: 0.36 },
                        }
                  }
                  transition={{
                    y: {
                      duration: reduceMotion ? 0 : 0.84,
                      delay: reduceMotion ? 0 : 0.1 + idx * 0.068,
                      ease: EASE_OUT,
                    },
                    color: {
                      duration: reduceMotion ? 0 : 1.35,
                      delay: reduceMotion ? 0 : 0.1 + idx * 0.068,
                      times: [0, 0.55, 1],
                      ease: "easeOut",
                    },
                  }}
                >
                  {item.ch}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.nav
            aria-label={english ? "Primary sections" : "核心入口"}
            className="minimal-nav-list"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            onMouseLeave={() => setHoveredId(null)}
            transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : 0.52, ease: EASE_OUT }}
          >
            {items.map((item) => {
              const active = hoveredId === item.id;
              return (
                <Link
                  className={`minimal-nav-row ${active ? "active" : ""}`}
                  href={item.href}
                  key={item.id}
                  onBlur={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                  onFocus={() => setHoveredId(item.id)}
                  onMouseEnter={() => setHoveredId(item.id)}
                >
                  {active ? (
                    <motion.span
                      aria-hidden="true"
                      className="minimal-nav-glider"
                      layoutId="minimal-nav-glider"
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: "spring", bounce: 0.12, duration: 0.38 }
                      }
                    />
                  ) : null}

                  <span className="minimal-nav-num">{item.num}</span>
                  <strong className="minimal-nav-label">{item.label}</strong>

                  <span className="minimal-nav-right">
                    {item.liveDot ? (
                      <i className={`minimal-dot ${relayReachable ? "online" : "offline"}`} aria-hidden="true" />
                    ) : null}
                    <span className="minimal-nav-meta">{item.meta}</span>
                    <span className="minimal-arrow-slot" aria-hidden="true">
                      <span className="minimal-arrow-a">↗</span>
                      <span className="minimal-arrow-b">↗</span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </motion.nav>
        </div>

        <motion.div
          aria-hidden="true"
          className="minimal-stage-wrap"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.65, delay: reduceMotion ? 0 : 0.14, ease: EASE_OUT }}
        >
          <KineticAstrolabe mode={hoveredId ?? "idle"} reduceMotion={Boolean(reduceMotion)} />
        </motion.div>
      </div>
    </section>
  );
}

function KineticAstrolabe({ mode, reduceMotion }: { mode: Mode; reduceMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<Mode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particles: Particle3D[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const [x, y, z] = targetPosition(i, PARTICLE_COUNT, modeRef.current, 0);
      return {
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        accent: i % 9 === 0,
        size: i % 9 === 0 ? 3.2 : i % 3 === 0 ? 2.2 : 1.55,
      };
    });

    const rot = {
      x: 0.34,
      y: -0.42,
      vx: 0,
      vy: 0.0042,
    };

    const pointer = {
      x: -9999,
      y: -9999,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    let cssWidth = 1;
    let cssHeight = 1;
    let dpr = 1;
    let raf = 0;
    let inViewport = true;
    let tabVisible = !document.hidden;
    let lastNow = performance.now();
    const t0 = lastNow;

    const stopLoop = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const startLoop = () => {
      if (raf || !inViewport || !tabVisible) return;
      lastNow = performance.now();
      raf = window.requestAnimationFrame(draw);
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssWidth = Math.max(1, rect.width);
      cssHeight = Math.max(1, rect.height);
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
      if (reduceMotion) {
        stopLoop();
        raf = window.requestAnimationFrame(draw);
      }
    };

    const draw = (now: number) => {
      raf = 0;
      if (!inViewport || !tabVisible) return;

      const dtFactor = Math.min(2.5, Math.max(0.25, (now - lastNow) / 16.67));
      lastNow = now;
      const w = cssWidth;
      const h = cssHeight;
      const cx = w / 2;
      const cy = h / 2;
      const scale = Math.min(w, h) / 390;
      const t = reduceMotion ? 0 : (now - t0) * 0.001;
      const currentMode = modeRef.current;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Outer precision astronomical dial & breathing rings
      const outerR = Math.min(w, h) * 0.43;
      ctx.strokeStyle = "rgba(22, 22, 21, 0.085)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([2, 6]);
      ctx.strokeStyle = "rgba(22, 22, 21, 0.07)";
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 48 Rotating compass ticks around outer rim
      const tickOffset = reduceMotion ? 0 : t * 0.06;
      ctx.strokeStyle = "rgba(22, 22, 21, 0.16)";
      ctx.beginPath();
      for (let i = 0; i < 48; i += 1) {
        const a = (i / 48) * Math.PI * 2 + tickOffset;
        const inner = i % 6 === 0 ? outerR - 8 : outerR - 4;
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
      }
      ctx.stroke();

      // Subtle center crosshair
      ctx.strokeStyle = "rgba(22, 22, 21, 0.07)";
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();

      // Rotation momentum update (Apple-style continuous handoff, frame-rate independent)
      if (!reduceMotion) {
        if (!pointer.dragging) {
          const baseSpin = currentMode === "cv" ? 0.0015 : 0.0042;
          rot.vy += (baseSpin - rot.vy) * Math.min(1, 0.04 * dtFactor);
          rot.vx *= Math.pow(0.94, dtFactor);
          rot.y += rot.vy * dtFactor;
          rot.x += (0.32 + Math.sin(t * 0.45) * 0.14 - rot.x) * Math.min(1, 0.03 * dtFactor) + rot.vx * dtFactor;
        }
      }

      const cosY = Math.cos(rot.y);
      const sinY = Math.sin(rot.y);
      const cosX = Math.cos(rot.x);
      const sinX = Math.sin(rot.x);

      // Update particle spring physics & project 3D -> 2D
      const projected: Array<{ sx: number; sy: number; z: number; depth: number; p: Particle3D }> = [];

      for (let i = 0; i < PARTICLE_COUNT; i += 1) {
        const p = particles[i];
        const [tx, ty, tz] = targetPosition(i, PARTICLE_COUNT, currentMode, t);

        if (reduceMotion) {
          p.x = tx;
          p.y = ty;
          p.z = tz;
        } else {
          // Critically-damped spring morphing
          const stiffness = 0.075;
          const damping = 0.78;
          p.vx = (p.vx + (tx - p.x) * stiffness) * damping;
          p.vy = (p.vy + (ty - p.y) * stiffness) * damping;
          p.vz = (p.vz + (tz - p.z) * stiffness) * damping;
          p.x += p.vx;
          p.y += p.vy;
          p.z += p.vz;
        }

        // Rotate Y then X
        const rx = p.x * cosY - p.z * sinY;
        const rz1 = p.x * sinY + p.z * cosY;
        const ry = p.y * cosX - rz1 * sinX;
        const rz = p.y * sinX + rz1 * cosX;

        const fov = 440;
        const perspective = fov / (fov + rz * scale);
        let sx = cx + rx * scale * perspective;
        let sy = cy + ry * scale * perspective;

        // Subtle cursor magnetic push
        if (!pointer.dragging && pointer.x > 0) {
          const dx = sx - pointer.x;
          const dy = sy - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 96 && dist > 0.1) {
            const push = ((96 - dist) / 96) * 16;
            sx += (dx / dist) * push;
            sy += (dy / dist) * push;
          }
        }

        projected.push({ sx, sy, z: rz, depth: perspective, p });
      }

      // Draw fine structural filaments between nearby projected nodes
      const maxDist = (currentMode === "portfolio" ? 76 : currentMode === "relay" ? 68 : 74) * scale;
      const maxDistSq = maxDist * maxDist;

      for (let i = 0; i < projected.length; i += 1) {
        const a = projected[i];
        let links = 0;
        for (let j = i + 1; j < projected.length; j += 1) {
          if (links >= 3) break;
          const b = projected[j];
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const dSq = dx * dx + dy * dy;
          if (dSq < maxDistSq) {
            links += 1;
            const alpha = (1 - Math.sqrt(dSq) / maxDist) * 0.24 * Math.min(1.15, (a.depth + b.depth) * 0.5);
            const isVermilionEdge = a.p.accent && b.p.accent;
            ctx.strokeStyle = isVermilionEdge
              ? `rgba(201, 61, 30, ${(alpha * 1.8).toFixed(3)})`
              : `rgba(22, 22, 21, ${alpha.toFixed(3)})`;
            ctx.lineWidth = isVermilionEdge ? 1.15 : 0.75;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      // Sort back-to-front by z depth for crisp occlusion
      projected.sort((a, b) => b.z - a.z);

      for (const item of projected) {
        const { sx, sy, depth, p } = item;
        const r = Math.max(1.1, p.size * depth * scale);
        const alpha = Math.max(0.22, Math.min(0.95, (depth - 0.62) * 1.65));

        if (p.accent) {
          ctx.beginPath();
          ctx.arc(sx, sy, r * 2.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(201, 61, 30, ${(alpha * 0.16).toFixed(3)})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(201, 61, 30, ${Math.min(1, alpha + 0.15).toFixed(3)})`;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(22, 22, 21, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      ctx.restore();

      if (!reduceMotion && inViewport && tabVisible) {
        raf = window.requestAnimationFrame(draw);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (inViewport !== visible) {
          inViewport = visible;
          if (visible && !reduceMotion) startLoop();
          else stopLoop();
        }
      },
      { rootMargin: "120px" },
    );
    io.observe(wrap);

    const onVisibility = () => {
      tabVisible = !document.hidden;
      if (tabVisible && !reduceMotion) startLoop();
      else stopLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);

    startLoop();

    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointer.dragging = true;
      pointer.lastX = e.clientX;
      pointer.lastY = e.clientY;
      canvas.style.cursor = "grabbing";
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;

      if (pointer.dragging) {
        const dx = e.clientX - pointer.lastX;
        const dy = e.clientY - pointer.lastY;
        pointer.lastX = e.clientX;
        pointer.lastY = e.clientY;
        rot.vy = dx * 0.008;
        rot.vx = dy * 0.008;
        rot.y += rot.vy;
        rot.x = Math.max(-1.2, Math.min(1.2, rot.x + rot.vx));
        if (reduceMotion) {
          window.cancelAnimationFrame(raf);
          raf = window.requestAnimationFrame(draw);
        }
      }
    };

    const onPointerUp = () => {
      pointer.dragging = false;
      canvas.style.cursor = "grab";
    };

    const onPointerLeave = () => {
      pointer.dragging = false;
      pointer.x = -9999;
      pointer.y = -9999;
      canvas.style.cursor = "grab";
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    return () => {
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [reduceMotion]);

  return (
    <div className="kinetic-astrolabe" ref={wrapRef}>
      <canvas ref={canvasRef} />
    </div>
  );
}
