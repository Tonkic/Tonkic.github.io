"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useLanguage } from "@/components/LanguageProvider";
import type { BlogGraphData, BlogGraphNode, GraphDomain } from "@/lib/blog-source";

type PositionedNode = BlogGraphNode & {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  r: number;
  phase: number;
};

const DOMAIN_COLORS: Record<GraphDomain, string> = {
  ai: "#e05a3a",
  exam: "#5ec294",
  math: "#e8b954",
};

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const computeLayout = (data: BlogGraphData) => {
  const hubs = [...data.nodes.filter((n) => n.kind === "hub")].sort((a, b) => b.weight - a.weight);
  const notes = data.nodes.filter((n) => n.kind === "note");

  const positioned = new Map<string, PositionedNode>();
  const hubChildren = new Map<string, BlogGraphNode[]>();

  for (const edge of data.edges) {
    if (edge.kind === "topic") {
      const list = hubChildren.get(edge.source) ?? [];
      const note = notes.find((n) => n.id === edge.target);
      if (note) list.push(note);
      hubChildren.set(edge.source, list);
    }
  }

  // Concentric two-tier layout: top 4 largest hubs occupy the inner core (eliminating hollow center),
  // remaining hubs distribute cleanly along an elliptical outer belt weighted by cluster size.
  const coreHubs = hubs.slice(0, 4);
  const outerHubs = hubs.slice(4);

  const placeHubAndNotes = (hub: BlogGraphNode, x: number, y: number, index: number, spreadScale: number) => {
    const r = Math.min(10, 5 + Math.sqrt(hub.weight) * 0.58);
    positioned.set(hub.id, {
      ...hub,
      x,
      y,
      baseX: x,
      baseY: y,
      r,
      phase: index * 0.85,
    });

    const children = hubChildren.get(hub.id) ?? [];
    children.forEach((child, childIdx) => {
      const a = childIdx * GOLDEN_ANGLE + index * 0.6;
      const dist = (13 + Math.sqrt(childIdx + 1) * 9.2) * spreadScale;
      const nx = x + Math.cos(a) * dist * 1.15;
      const ny = y + Math.sin(a) * dist * 0.88;
      positioned.set(child.id, {
        ...child,
        x: nx,
        y: ny,
        baseX: nx,
        baseY: ny,
        r: Math.min(5.6, 2.5 + (child.weight - 1) * 0.8),
        phase: (index * 7 + childIdx) * 0.37,
      });
    });
  };

  coreHubs.forEach((hub, i) => {
    const angle = (i / Math.max(coreHubs.length, 1)) * Math.PI * 2 - Math.PI * 0.72;
    const rx = 152;
    const ry = 46;
    placeHubAndNotes(hub, Math.cos(angle) * rx, Math.sin(angle) * ry, i, 0.96);
  });

  const domainOrder: GraphDomain[] = ["ai", "exam", "math"];
  const sortedOuter = [...outerHubs].sort(
    (a, b) => domainOrder.indexOf(a.domain) - domainOrder.indexOf(b.domain) || b.weight - a.weight,
  );
  const totalOuterWeight = sortedOuter.reduce((sum, h) => sum + Math.sqrt(h.weight) + 1.4, 0) || 1;
  let accum = 0;

  sortedOuter.forEach((hub, i) => {
    const span = Math.sqrt(hub.weight) + 1.4;
    const frac = (accum + span / 2) / totalOuterWeight;
    accum += span;
    const angle = frac * Math.PI * 2 - Math.PI / 2;
    const stagger = i % 2 === 0 ? 1 : 0.84;
    const rx = 385 * stagger;
    const ry = 128 * stagger;
    placeHubAndNotes(hub, Math.cos(angle) * rx, Math.sin(angle) * ry, i + 4, 0.9);
  });

  for (let iter = 0; iter < 10; iter += 1) {
    for (const edge of data.edges) {
      if (edge.kind !== "ref") continue;
      const a = positioned.get(edge.source);
      const b = positioned.get(edge.target);
      if (!a || !b) continue;
      const dx = b.baseX - a.baseX;
      const dy = b.baseY - a.baseY;
      a.baseX += dx * 0.03;
      a.baseY += dy * 0.03;
      b.baseX -= dx * 0.03;
      b.baseY -= dy * 0.03;
      a.x = a.baseX;
      a.y = a.baseY;
      b.x = b.baseX;
      b.y = b.baseY;
    }
  }

  return [...positioned.values()];
};

export function BlogKnowledgeGraph({ data }: { data: BlogGraphData }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { t } = useLanguage();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeDomain, setActiveDomain] = useState<"all" | GraphDomain>("all");
  const [focusedTopic, setFocusedTopic] = useState<string | null>(null);
  const [hovered, setHovered] = useState<{ node: PositionedNode; screenX: number; screenY: number } | null>(null);
  const [paused, setPaused] = useState(false);

  const nodes = useMemo(() => computeLayout(data), [data]);

  const primaryLabelIds = useMemo(() => {
    const topHubs = [...data.nodes.filter((n) => n.kind === "hub")]
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 9)
      .map((n) => n.id);
    return new Set(topHubs);
  }, [data.nodes]);

  const counts = useMemo(() => {
    let ai = 0;
    let exam = 0;
    let math = 0;
    for (const n of data.nodes) {
      if (n.kind !== "note") continue;
      if (n.domain === "ai") ai += 1;
      else if (n.domain === "exam") exam += 1;
      else math += 1;
    }
    return { ai, exam, math };
  }, [data.nodes]);

  const adjacency = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const edge of data.edges) {
      if (!map.has(edge.source)) map.set(edge.source, new Set());
      if (!map.has(edge.target)) map.set(edge.target, new Set());
      map.get(edge.source)!.add(edge.target);
      map.get(edge.target)!.add(edge.source);
    }
    return map;
  }, [data.edges]);

  const cameraRef = useRef({ x: 0, y: 0, zoom: 1, targetX: 0, targetY: 0, targetZoom: 1 });
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, camStartX: 0, camStartY: 0 });
  const hoveredIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (focusedTopic) {
      const hub = nodes.find((n) => n.kind === "hub" && n.topic === focusedTopic);
      if (hub) {
        cameraRef.current.targetX = -hub.baseX;
        cameraRef.current.targetY = -hub.baseY;
        cameraRef.current.targetZoom = 1.65;
        return;
      }
    }

    if (activeDomain === "all") {
      cameraRef.current.targetX = 0;
      cameraRef.current.targetY = 0;
      cameraRef.current.targetZoom = 1;
      return;
    }

    const matching = nodes.filter((n) => n.domain === activeDomain);
    if (matching.length) {
      const cx = matching.reduce((s, n) => s + n.baseX, 0) / matching.length;
      const cy = matching.reduce((s, n) => s + n.baseY, 0) / matching.length;
      cameraRef.current.targetX = -cx * 0.75;
      cameraRef.current.targetY = -cy * 0.75;
      cameraRef.current.targetZoom = activeDomain === "ai" ? 1.08 : 1.42;
    }
  }, [activeDomain, focusedTopic, nodes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const mountTime = performance.now();
    let rafId = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const render = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const cam = cameraRef.current;

      const lerpFactor = reduceMotion ? 1 : 0.14;
      cam.x += (cam.targetX - cam.x) * lerpFactor;
      cam.y += (cam.targetY - cam.y) * lerpFactor;
      cam.zoom += (cam.targetZoom - cam.zoom) * lerpFactor;

      const elapsed = now - mountTime;
      const introProgress = reduceMotion ? 1 : Math.min(1, elapsed / 750);
      const introEase = 1 - Math.pow(1 - introProgress, 4);

      const animateDrift = !reduceMotion && !paused;
      const tSec = now * 0.001;

      for (const node of nodes) {
        const driftX = animateDrift ? Math.cos(tSec * 0.52 + node.phase) * (node.kind === "hub" ? 0.9 : 1.8) : 0;
        const driftY = animateDrift ? Math.sin(tSec * 0.45 + node.phase) * (node.kind === "hub" ? 0.9 : 1.8) : 0;
        node.x = (node.baseX + driftX) * introEase;
        node.y = (node.baseY + driftY) * introEase;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle anodized instrument reticle & orbital guides
      ctx.strokeStyle = "rgba(243, 239, 230, 0.045)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.moveTo(width / 2, 0);
      ctx.lineTo(width / 2, height);
      ctx.stroke();

      ctx.font = "500 10px monospace";
      ctx.fillStyle = "rgba(243, 239, 230, 0.34)";
      ctx.textAlign = "left";
      ctx.fillText(`ATLAS // ${counts.ai + counts.exam + counts.math} NODES`, 14, height - 11);
      ctx.textAlign = "right";
      ctx.fillText(`SCALE ${cam.zoom.toFixed(2)}x`, width - 14, height - 11);

      const scale = Math.min(width / 920, height / 345) * cam.zoom;
      const centerX = width / 2 + cam.x * scale;
      const centerY = height / 2 + cam.y * scale;

      const hoveredId = hoveredIdRef.current;
      const neighbors = hoveredId ? adjacency.get(hoveredId) : null;

      const isNodeHighlighted = (node: PositionedNode) => {
        if (focusedTopic && node.topic !== focusedTopic) return false;
        if (activeDomain !== "all" && node.domain !== activeDomain) return false;
        return true;
      };

      for (const edge of data.edges) {
        const a = nodeMap.get(edge.source);
        const b = nodeMap.get(edge.target);
        if (!a || !b) continue;

        const activePair = hoveredId && (edge.source === hoveredId || edge.target === hoveredId);
        const visibleCluster = isNodeHighlighted(a) && isNodeHighlighted(b);

        ctx.beginPath();
        ctx.moveTo(centerX + a.x * scale, centerY + a.y * scale);
        ctx.lineTo(centerX + b.x * scale, centerY + b.y * scale);

        if (activePair) {
          ctx.strokeStyle = edge.kind === "ref" ? "rgba(232, 185, 84, 0.92)" : "rgba(224, 90, 58, 0.78)";
          ctx.lineWidth = edge.kind === "ref" ? 1.6 : 1.15;
        } else if (!visibleCluster || hoveredId) {
          ctx.strokeStyle = "rgba(243, 239, 230, 0.03)";
          ctx.lineWidth = 0.6;
        } else {
          ctx.strokeStyle = edge.kind === "ref" ? "rgba(232, 185, 84, 0.28)" : "rgba(243, 239, 230, 0.085)";
          ctx.lineWidth = edge.kind === "ref" ? 1 : 0.7;
        }
        ctx.stroke();
      }

      for (const node of nodes) {
        const sx = centerX + node.x * scale;
        const sy = centerY + node.y * scale;
        if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

        const isHovered = hoveredId === node.id;
        const isNeighbor = neighbors?.has(node.id) ?? false;
        const inFilter = isNodeHighlighted(node);
        const dimmed = !inFilter || Boolean(hoveredId && !isHovered && !isNeighbor);

        const color = DOMAIN_COLORS[node.domain];
        const radius = Math.max(2, node.r * Math.pow(cam.zoom, 0.35) * (isHovered ? 1.38 : 1));

        if ((node.kind === "hub" || isHovered) && !dimmed) {
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = node.domain === "ai"
            ? "rgba(224, 90, 58, 0.16)"
            : node.domain === "exam"
              ? "rgba(94, 194, 148, 0.15)"
              : "rgba(232, 185, 84, 0.16)";
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.globalAlpha = dimmed ? 0.14 : node.kind === "hub" || isHovered || isNeighbor ? 1 : 0.78;
        ctx.fillStyle = isHovered ? "#ffffff" : color;
        ctx.fill();

        const showHubLabel =
          node.kind === "hub" &&
          !dimmed &&
          (primaryLabelIds.has(node.id) || isHovered || cam.zoom > 1.25 || activeDomain !== "all" || Boolean(focusedTopic));

        if (showHubLabel) {
          ctx.font = `600 ${Math.max(10, Math.min(11.5, 10.5 * Math.pow(cam.zoom, 0.2)))}px var(--font-sans), sans-serif`;
          ctx.fillStyle = "rgba(243, 239, 230, 0.92)";
          ctx.textAlign = "center";
          ctx.fillText(node.label, sx, sy - radius - 5);
        }
      }

      ctx.globalAlpha = 1;
      ctx.restore();

      if (animateDrift || Math.abs(cam.targetX - cam.x) > 0.05 || Math.abs(cam.targetZoom - cam.zoom) > 0.002 || introProgress < 1) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);

    const kickLoop = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(render);
    };

    const pickNode = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      const cam = cameraRef.current;
      const scale = Math.min(rect.width / 920, rect.height / 345) * cam.zoom;
      const centerX = rect.width / 2 + cam.x * scale;
      const centerY = rect.height / 2 + cam.y * scale;

      let best: PositionedNode | null = null;
      let bestDist = 18;

      for (const node of nodes) {
        const sx = centerX + node.x * scale;
        const sy = centerY + node.y * scale;
        const d = Math.hypot(mx - sx, my - sy);
        const hitRadius = Math.max(9, node.r * Math.pow(cam.zoom, 0.35) + 5);
        if (d < hitRadius && d < bestDist) {
          best = node;
          bestDist = d;
        }
      }

      return best ? { node: best, screenX: mx, screenY: my } : null;
    };

    const onPointerDown = (event: PointerEvent) => {
      dragRef.current = {
        active: true,
        moved: false,
        startX: event.clientX,
        startY: event.clientY,
        camStartX: cameraRef.current.targetX,
        camStartY: cameraRef.current.targetY,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (dragRef.current.active) {
        const dx = event.clientX - dragRef.current.startX;
        const dy = event.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
        const rect = canvas.getBoundingClientRect();
        const scale = Math.min(rect.width / 920, rect.height / 345) * cameraRef.current.zoom;
        cameraRef.current.targetX = dragRef.current.camStartX + dx / scale;
        cameraRef.current.targetY = dragRef.current.camStartY + dy / scale;
        canvas.style.cursor = "grabbing";
        setHovered(null);
        hoveredIdRef.current = null;
        kickLoop();
        return;
      }

      const hit = pickNode(event.clientX, event.clientY);
      const nextId = hit?.node.id ?? null;
      if (hoveredIdRef.current !== nextId) {
        hoveredIdRef.current = nextId;
        kickLoop();
      }
      setHovered(hit);
      canvas.style.cursor = hit ? "pointer" : "grab";
    };

    const onPointerUp = (event: PointerEvent) => {
      const wasMoved = dragRef.current.moved;
      dragRef.current.active = false;
      canvas.style.cursor = hoveredIdRef.current ? "pointer" : "grab";

      if (!wasMoved) {
        const hit = pickNode(event.clientX, event.clientY);
        if (hit?.node.kind === "note" && hit.node.href) {
          router.push(hit.node.href);
        } else if (hit?.node.kind === "hub") {
          setFocusedTopic((prev) => (prev === hit.node.topic ? null : hit.node.topic));
        } else if (focusedTopic) {
          setFocusedTopic(null);
        }
      }
    };

    const onPointerLeave = () => {
      dragRef.current.active = false;
      if (hoveredIdRef.current) {
        hoveredIdRef.current = null;
        kickLoop();
      }
      setHovered(null);
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.12 : 0.9;
      cameraRef.current.targetZoom = Math.min(2.8, Math.max(0.65, cameraRef.current.targetZoom * factor));
      kickLoop();
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [activeDomain, adjacency, counts.ai, counts.exam, counts.math, data.edges, focusedTopic, nodes, paused, primaryLabelIds, reduceMotion, router]);

  const selectDomain = (domain: "all" | GraphDomain) => {
    setFocusedTopic(null);
    setActiveDomain(domain);
  };

  const resetView = () => {
    setFocusedTopic(null);
    setActiveDomain("all");
    cameraRef.current.targetX = 0;
    cameraRef.current.targetY = 0;
    cameraRef.current.targetZoom = 1;
  };

  return (
    <section className="vault-graph-stage" aria-label="Knowledge Constellation">
      <header className="vault-graph-bar">
        <div className="vault-graph-tabs" role="tablist" aria-label="Knowledge domains">
          {(
            [
              { id: "all", label: t("blog.graphAll") },
              { id: "ai", label: t("blog.graphAi"), count: counts.ai, dot: DOMAIN_COLORS.ai },
              { id: "exam", label: t("blog.graphExam"), count: counts.exam, dot: DOMAIN_COLORS.exam },
              { id: "math", label: t("blog.graphMath"), count: counts.math, dot: DOMAIN_COLORS.math },
            ] as const
          ).map((item) => {
            const active = activeDomain === item.id && !focusedTopic;
            return (
              <button
                aria-selected={active}
                className={`vault-graph-tab ${active ? "active" : ""}`}
                key={item.id}
                onClick={() => selectDomain(item.id)}
                role="tab"
                type="button"
              >
                {"dot" in item ? <i style={{ background: item.dot }} aria-hidden="true" /> : null}
                <span>{item.label}</span>
                {"count" in item ? <small>{item.count}</small> : null}
              </button>
            );
          })}
          {focusedTopic ? (
            <button className="vault-graph-tab active" onClick={() => setFocusedTopic(null)} type="button">
              <span>{focusedTopic} ×</span>
            </button>
          ) : null}
        </div>

        <div className="vault-graph-controls">
          {(activeDomain !== "all" || focusedTopic) ? (
            <button className="vault-graph-icon-btn" onClick={resetView} type="button">
              {t("blog.graphReset")}
            </button>
          ) : null}
          {!reduceMotion ? (
            <button
              aria-label={paused ? t("blog.graphPlay") : t("blog.graphPause")}
              className="vault-graph-icon-btn"
              onClick={() => setPaused((v) => !v)}
              type="button"
            >
              {paused ? "▶" : "❚❚"}
            </button>
          ) : null}
        </div>
      </header>

      <div className="vault-graph-canvas-wrap" ref={containerRef} data-lenis-prevent>
        <canvas ref={canvasRef} />
        {hovered ? (
          <div
            className="vault-graph-tooltip"
            style={{
              transform: `translate(${Math.min(hovered.screenX + 14, (containerRef.current?.clientWidth ?? 600) - 210)}px, ${Math.max(12, hovered.screenY - 38)}px)`,
            }}
          >
            <small>{hovered.node.topic}</small>
            <strong>
              {hovered.node.label}
              {hovered.node.kind === "note" ? " ↗" : ` (${hovered.node.weight})`}
            </strong>
          </div>
        ) : null}
      </div>
    </section>
  );
}
