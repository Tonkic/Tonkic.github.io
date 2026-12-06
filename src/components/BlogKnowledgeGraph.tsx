"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import type { CompactBlogGraphData, GraphDomain } from "@/lib/blog-types";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

type PositionedNode = {
  id: string;
  label: string;
  href?: string;
  domain: GraphDomain;
  topic: string;
  kind: "hub" | "note";
  weight: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  r: number;
  phase: number;
  idx: number;
};

type EdgePair = {
  a: PositionedNode;
  b: PositionedNode;
  kind: "topic" | "ref";
};

const DOMAINS: readonly GraphDomain[] = ["ai", "exam", "math"];

const DOMAIN_COLORS: Record<GraphDomain, string> = {
  ai: "#e05a3a",
  exam: "#5ec294",
  math: "#e8b954",
};

const DOMAIN_HALO: Record<GraphDomain, string> = {
  ai: "rgba(224, 90, 58, 0.16)",
  exam: "rgba(94, 194, 148, 0.15)",
  math: "rgba(232, 185, 84, 0.16)",
};

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const AMBIENT_FRAME_MS = 34; // ~30fps for calm background drift; full native fps during interaction

const buildGraphLayout = (data: CompactBlogGraphData) => {
  const hubCount = data.hubs.length;
  const hubOrder = data.hubs
    .map((tuple, origIdx) => ({ label: tuple[0], domain: DOMAINS[tuple[1]], weight: tuple[2], origIdx }))
    .sort((a, b) => b.weight - a.weight);

  const childrenByHub: number[][] = Array.from({ length: hubCount }, () => []);
  let ai = 0;
  let exam = 0;
  let math = 0;
  for (let i = 0; i < data.notes.length; i += 1) {
    const hubIdx = data.notes[i][2];
    childrenByHub[hubIdx].push(i);
    const domainIdx = data.hubs[hubIdx][1];
    if (domainIdx === 0) ai += 1;
    else if (domainIdx === 1) exam += 1;
    else math += 1;
  }

  const hubNodes = new Array<PositionedNode>(hubCount);
  const noteNodes = new Array<PositionedNode>(data.notes.length);
  const nodes: PositionedNode[] = [];

  const placeHubAndNotes = (
    hub: { label: string; domain: GraphDomain; weight: number; origIdx: number },
    x: number,
    y: number,
    orderIdx: number,
    spreadScale: number,
  ) => {
    const r = Math.min(10, 5 + Math.sqrt(hub.weight) * 0.58);
    const hubNode: PositionedNode = {
      id: `h:${hub.origIdx}`,
      label: hub.label,
      domain: hub.domain,
      topic: hub.label,
      kind: "hub",
      weight: hub.weight,
      x,
      y,
      baseX: x,
      baseY: y,
      r,
      phase: orderIdx * 0.85,
      idx: nodes.length,
    };
    hubNodes[hub.origIdx] = hubNode;
    nodes.push(hubNode);

    const children = childrenByHub[hub.origIdx];
    for (let childIdx = 0; childIdx < children.length; childIdx += 1) {
      const noteOrigIdx = children[childIdx];
      const [slug, title, , weight] = data.notes[noteOrigIdx];
      const a = childIdx * GOLDEN_ANGLE + orderIdx * 0.6;
      const dist = (13 + Math.sqrt(childIdx + 1) * 9.2) * spreadScale;
      const nx = x + Math.cos(a) * dist * 1.15;
      const ny = y + Math.sin(a) * dist * 0.88;
      const noteNode: PositionedNode = {
        id: slug,
        label: title,
        href: `/blog/${slug}/`,
        domain: hub.domain,
        topic: hub.label,
        kind: "note",
        weight,
        x: nx,
        y: ny,
        baseX: nx,
        baseY: ny,
        r: Math.min(5.6, 2.5 + (weight - 1) * 0.8),
        phase: (orderIdx * 7 + childIdx) * 0.37,
        idx: nodes.length,
      };
      noteNodes[noteOrigIdx] = noteNode;
      nodes.push(noteNode);
    }
  };

  const coreHubs = hubOrder.slice(0, 4);
  const outerHubs = hubOrder.slice(4);

  coreHubs.forEach((hub, i) => {
    const angle = (i / Math.max(coreHubs.length, 1)) * Math.PI * 2 - Math.PI * 0.72;
    placeHubAndNotes(hub, Math.cos(angle) * 152, Math.sin(angle) * 46, i, 0.96);
  });

  const sortedOuter = [...outerHubs].sort(
    (a, b) => DOMAINS.indexOf(a.domain) - DOMAINS.indexOf(b.domain) || b.weight - a.weight,
  );
  const totalOuterWeight = sortedOuter.reduce((sum, h) => sum + Math.sqrt(h.weight) + 1.4, 0) || 1;
  let accum = 0;

  sortedOuter.forEach((hub, i) => {
    const span = Math.sqrt(hub.weight) + 1.4;
    const frac = (accum + span / 2) / totalOuterWeight;
    accum += span;
    const angle = frac * Math.PI * 2 - Math.PI / 2;
    const stagger = i % 2 === 0 ? 1 : 0.84;
    placeHubAndNotes(hub, Math.cos(angle) * 385 * stagger, Math.sin(angle) * 128 * stagger, i + 4, 0.9);
  });

  for (let iter = 0; iter < 10; iter += 1) {
    for (let i = 0; i < data.refs.length; i += 1) {
      const [srcIdx, tgtIdx] = data.refs[i];
      const a = noteNodes[srcIdx];
      const b = noteNodes[tgtIdx];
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

  const edges: EdgePair[] = [];
  const adjacency: Set<number>[] = Array.from({ length: nodes.length }, () => new Set<number>());

  for (let i = 0; i < data.notes.length; i += 1) {
    const h = hubNodes[data.notes[i][2]];
    const n = noteNodes[i];
    if (!h || !n) continue;
    edges.push({ a: h, b: n, kind: "topic" });
    adjacency[h.idx].add(n.idx);
    adjacency[n.idx].add(h.idx);
  }

  for (let i = 0; i < data.refs.length; i += 1) {
    const a = noteNodes[data.refs[i][0]];
    const b = noteNodes[data.refs[i][1]];
    if (!a || !b) continue;
    edges.push({ a, b, kind: "ref" });
    adjacency[a.idx].add(b.idx);
    adjacency[b.idx].add(a.idx);
  }

  const primaryLabelIdx = new Set(hubOrder.slice(0, 9).map((h) => hubNodes[h.origIdx].idx));

  return { nodes, hubNodes, edges, adjacency, primaryLabelIdx, counts: { ai, exam, math } };
};

export function BlogKnowledgeGraph({ data }: { data: CompactBlogGraphData }) {
  const router = useRouter();
  const reduceMotion = usePrefersReducedMotion();
  const { t } = useLanguage();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [activeDomain, setActiveDomain] = useState<"all" | GraphDomain>("all");
  const [focusedTopic, setFocusedTopic] = useState<string | null>(null);
  const [hovered, setHovered] = useState<{ node: PositionedNode; screenX: number; screenY: number } | null>(null);
  const [paused, setPaused] = useState(false);

  const graph = useMemo(() => buildGraphLayout(data), [data]);

  const activeDomainRef = useRef(activeDomain);
  const focusedTopicRef = useRef(focusedTopic);
  const pausedRef = useRef(paused);
  const reduceMotionRef = useRef(reduceMotion);
  const kickLoopRef = useRef<(() => void) | null>(null);

  activeDomainRef.current = activeDomain;
  focusedTopicRef.current = focusedTopic;
  pausedRef.current = paused;
  reduceMotionRef.current = reduceMotion;

  const cameraRef = useRef({ x: 0, y: 0, zoom: 1, targetX: 0, targetY: 0, targetZoom: 1 });
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, camStartX: 0, camStartY: 0 });
  const hoveredIdxRef = useRef<number>(-1);

  useEffect(() => {
    if (focusedTopic) {
      const hub = graph.hubNodes.find((n) => n.topic === focusedTopic);
      if (hub) {
        cameraRef.current.targetX = -hub.baseX;
        cameraRef.current.targetY = -hub.baseY;
        cameraRef.current.targetZoom = 1.65;
        kickLoopRef.current?.();
        return;
      }
    }

    if (activeDomain === "all") {
      cameraRef.current.targetX = 0;
      cameraRef.current.targetY = 0;
      cameraRef.current.targetZoom = 1;
      kickLoopRef.current?.();
      return;
    }

    let sumX = 0;
    let sumY = 0;
    let count = 0;
    for (let i = 0; i < graph.nodes.length; i += 1) {
      const n = graph.nodes[i];
      if (n.domain === activeDomain) {
        sumX += n.baseX;
        sumY += n.baseY;
        count += 1;
      }
    }
    if (count > 0) {
      cameraRef.current.targetX = -(sumX / count) * 0.75;
      cameraRef.current.targetY = -(sumY / count) * 0.75;
      cameraRef.current.targetZoom = activeDomain === "ai" ? 1.08 : 1.42;
      kickLoopRef.current?.();
    }
  }, [activeDomain, focusedTopic, graph]);

  useEffect(() => {
    kickLoopRef.current?.();
  }, [paused, reduceMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const computedSans = window.getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    const totalNoteCount = graph.counts.ai + graph.counts.exam + graph.counts.math;
    const mountTime = performance.now();
    let rafId = 0;
    let ambientTimer = 0;
    let inViewport = true;
    let tabVisible = !document.hidden;
    let cssWidth = 1;
    let cssHeight = 1;
    let dpr = 1;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssWidth = Math.max(1, rect.width);
      cssHeight = Math.max(1, rect.height);
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
      kickLoop();
    };

    const scheduleNext = (immediate: boolean) => {
      if (rafId || ambientTimer || !inViewport || !tabVisible) return;
      if (immediate) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ambientTimer = window.setTimeout(() => {
          ambientTimer = 0;
          if (!rafId && inViewport && tabVisible) {
            rafId = window.requestAnimationFrame(render);
          }
        }, AMBIENT_FRAME_MS);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (ambientTimer) {
        window.clearTimeout(ambientTimer);
        ambientTimer = 0;
      }
    };

    const kickLoop = () => {
      if (ambientTimer) {
        window.clearTimeout(ambientTimer);
        ambientTimer = 0;
      }
      if (!inViewport || !tabVisible) return;
      if (!rafId) rafId = window.requestAnimationFrame(render);
    };
    kickLoopRef.current = kickLoop;

    const render = (now: number) => {
      rafId = 0;
      if (!inViewport || !tabVisible) return;

      const cam = cameraRef.current;
      const isReduced = reduceMotionRef.current;
      const isPaused = pausedRef.current;
      const elapsed = now - mountTime;
      const introProgress = isReduced ? 1 : Math.min(1, elapsed / 650);
      const isLerping =
        Math.abs(cam.targetX - cam.x) > 0.05 ||
        Math.abs(cam.targetY - cam.y) > 0.05 ||
        Math.abs(cam.targetZoom - cam.zoom) > 0.002;
      const isInteractive = dragRef.current.active || hoveredIdxRef.current >= 0 || isLerping || introProgress < 1;
      const animateDrift = !isReduced && !isPaused;

      const width = cssWidth;
      const height = cssHeight;

      const lerpFactor = isReduced ? 1 : 0.16;
      cam.x += (cam.targetX - cam.x) * lerpFactor;
      cam.y += (cam.targetY - cam.y) * lerpFactor;
      cam.zoom += (cam.targetZoom - cam.zoom) * lerpFactor;

      const introEase = 1 - Math.pow(1 - introProgress, 4);
      const tSec = now * 0.001;
      const domainFilter = activeDomainRef.current;
      const topicFilter = focusedTopicRef.current;
      const hoveredIdx = hoveredIdxRef.current;
      const neighbors = hoveredIdx >= 0 ? graph.adjacency[hoveredIdx] : null;

      const scale = Math.min(width / 920, height / 345) * cam.zoom;
      const centerX = width / 2 + cam.x * scale;
      const centerY = height / 2 + cam.y * scale;

      const { nodes, edges, primaryLabelIdx } = graph;
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        const driftScale = node.kind === "hub" ? 0.85 : 1.65;
        const driftX = animateDrift ? Math.cos(tSec * 0.5 + node.phase) * driftScale : 0;
        const driftY = animateDrift ? Math.sin(tSec * 0.43 + node.phase) * driftScale : 0;
        node.x = centerX + (node.baseX + driftX) * introEase * scale;
        node.y = centerY + (node.baseY + driftY) * introEase * scale;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Instrument reticle & scale labels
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
      ctx.fillText(`ATLAS // ${totalNoteCount} NODES`, 14, height - 11);
      ctx.textAlign = "right";
      ctx.fillText(`SCALE ${cam.zoom.toFixed(2)}x`, width - 14, height - 11);

      const matchesFilter = (node: PositionedNode) =>
        (!topicFilter || node.topic === topicFilter) &&
        (domainFilter === "all" || node.domain === domainFilter);

      // Batched edge passes: 4 stroke() calls instead of ~450 individual beginPath/stroke calls
      const drawEdgeBucket = (
        strokeStyle: string,
        lineWidth: number,
        predicate: (e: EdgePair) => boolean,
      ) => {
        ctx.beginPath();
        let hasAny = false;
        for (let i = 0; i < edges.length; i += 1) {
          const e = edges[i];
          if (!predicate(e)) continue;
          ctx.moveTo(e.a.x, e.a.y);
          ctx.lineTo(e.b.x, e.b.y);
          hasAny = true;
        }
        if (hasAny) {
          ctx.strokeStyle = strokeStyle;
          ctx.lineWidth = lineWidth;
          ctx.stroke();
        }
      };

      const hasHover = hoveredIdx >= 0;
      const hasFilter = domainFilter !== "all" || Boolean(topicFilter);

      if (hasHover || hasFilter) {
        drawEdgeBucket("rgba(243, 239, 230, 0.03)", 0.6, (e) => {
          const activePair = hasHover && (e.a.idx === hoveredIdx || e.b.idx === hoveredIdx);
          if (activePair) return false;
          return hasHover || !(matchesFilter(e.a) && matchesFilter(e.b));
        });
      }

      if (!hasHover) {
        drawEdgeBucket("rgba(243, 239, 230, 0.085)", 0.7, (e) =>
          e.kind === "topic" && (!hasFilter || (matchesFilter(e.a) && matchesFilter(e.b))),
        );
        drawEdgeBucket("rgba(232, 185, 84, 0.28)", 1, (e) =>
          e.kind === "ref" && (!hasFilter || (matchesFilter(e.a) && matchesFilter(e.b))),
        );
      } else {
        drawEdgeBucket("rgba(224, 90, 58, 0.78)", 1.15, (e) =>
          e.kind === "topic" && (e.a.idx === hoveredIdx || e.b.idx === hoveredIdx),
        );
        drawEdgeBucket("rgba(232, 185, 84, 0.92)", 1.6, (e) =>
          e.kind === "ref" && (e.a.idx === hoveredIdx || e.b.idx === hoveredIdx),
        );
      }

      const zoomPow = Math.pow(cam.zoom, 0.35);
      const labelFontSize = Math.max(10, Math.min(11.5, 10.5 * Math.pow(cam.zoom, 0.2)));
      const labelsToDraw: PositionedNode[] = [];

      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        const sx = node.x;
        const sy = node.y;
        if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

        const isHovered = hoveredIdx === node.idx;
        const isNeighbor = neighbors ? neighbors.has(node.idx) : false;
        const inFilter = matchesFilter(node);
        const dimmed = !inFilter || (hasHover && !isHovered && !isNeighbor);
        const radius = Math.max(2, node.r * zoomPow * (isHovered ? 1.38 : 1));

        if ((node.kind === "hub" || isHovered) && !dimmed) {
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 2.2, 0, Math.PI * 2);
          ctx.globalAlpha = 1;
          ctx.fillStyle = DOMAIN_HALO[node.domain];
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.globalAlpha = dimmed ? 0.14 : node.kind === "hub" || isHovered || isNeighbor ? 1 : 0.78;
        ctx.fillStyle = isHovered ? "#ffffff" : DOMAIN_COLORS[node.domain];
        ctx.fill();

        if (
          node.kind === "hub" &&
          !dimmed &&
          (primaryLabelIdx.has(node.idx) || isHovered || cam.zoom > 1.25 || hasFilter)
        ) {
          labelsToDraw.push(node);
        }
      }

      if (labelsToDraw.length > 0) {
        ctx.globalAlpha = 1;
        ctx.font = `600 ${labelFontSize.toFixed(1)}px ${computedSans}`;
        ctx.fillStyle = "rgba(243, 239, 230, 0.92)";
        ctx.textAlign = "center";
        for (let i = 0; i < labelsToDraw.length; i += 1) {
          const node = labelsToDraw[i];
          const radius = Math.max(2, node.r * zoomPow * (hoveredIdx === node.idx ? 1.38 : 1));
          ctx.fillText(node.label, node.x, node.y - radius - 5);
        }
      }

      ctx.restore();

      if (animateDrift || isLerping || introProgress < 1) {
        scheduleNext(isInteractive);
      }
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        if (inViewport !== visible) {
          inViewport = visible;
          if (visible) kickLoop();
          else stopLoop();
        }
      },
      { rootMargin: "120px" },
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      tabVisible = !document.hidden;
      if (tabVisible) kickLoop();
      else stopLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const pickNode = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      const zoomPow = Math.pow(cameraRef.current.zoom, 0.35);

      let best: PositionedNode | null = null;
      let bestDist = 18;

      for (let i = 0; i < graph.nodes.length; i += 1) {
        const node = graph.nodes[i];
        const d = Math.hypot(mx - node.x, my - node.y);
        const hitRadius = Math.max(9, node.r * zoomPow + 5);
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
        const scale = Math.min(cssWidth / 920, cssHeight / 345) * cameraRef.current.zoom;
        cameraRef.current.targetX = dragRef.current.camStartX + dx / scale;
        cameraRef.current.targetY = dragRef.current.camStartY + dy / scale;
        canvas.style.cursor = "grabbing";
        if (hoveredIdxRef.current !== -1) {
          hoveredIdxRef.current = -1;
          setHovered(null);
        }
        kickLoop();
        return;
      }

      const hit = pickNode(event.clientX, event.clientY);
      const nextIdx = hit ? hit.node.idx : -1;
      if (hoveredIdxRef.current !== nextIdx) {
        hoveredIdxRef.current = nextIdx;
        setHovered(hit);
        kickLoop();
      } else if (hit) {
        setHovered(hit);
      }
      canvas.style.cursor = hit ? "pointer" : "grab";
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!dragRef.current.active) return;
      const wasMoved = dragRef.current.moved;
      dragRef.current.active = false;
      canvas.style.cursor = hoveredIdxRef.current >= 0 ? "pointer" : "grab";

      if (!wasMoved) {
        const hit = pickNode(event.clientX, event.clientY);
        if (hit?.node.kind === "note" && hit.node.href) {
          router.push(hit.node.href);
        } else if (hit?.node.kind === "hub") {
          setFocusedTopic((prev) => (prev === hit.node.topic ? null : hit.node.topic));
        } else if (focusedTopicRef.current) {
          setFocusedTopic(null);
        }
      }
    };

    const onPointerLeave = () => {
      dragRef.current.active = false;
      if (hoveredIdxRef.current !== -1) {
        hoveredIdxRef.current = -1;
        setHovered(null);
        kickLoop();
      }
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
      kickLoopRef.current = null;
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [graph, router]);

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
    kickLoopRef.current?.();
  };

  return (
    <section className="vault-graph-stage" aria-label="Knowledge Constellation">
      <header className="vault-graph-bar">
        <div className="vault-graph-tabs" role="tablist" aria-label="Knowledge domains">
          {(
            [
              { id: "all", label: t("blog.graphAll") },
              { id: "ai", label: t("blog.graphAi"), count: graph.counts.ai, dot: DOMAIN_COLORS.ai },
              { id: "exam", label: t("blog.graphExam"), count: graph.counts.exam, dot: DOMAIN_COLORS.exam },
              { id: "math", label: t("blog.graphMath"), count: graph.counts.math, dot: DOMAIN_COLORS.math },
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

      <div className="vault-graph-canvas-wrap" ref={containerRef}>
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
