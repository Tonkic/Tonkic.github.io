"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "@/components/LanguageProvider";

type TopRepoPreview = {
  name: string;
  stars: number;
  language: string;
};

type FeaturedNotePreview = {
  title: string;
  href: string;
  topic: string;
};

type PortalId = "blog" | "portfolio" | "relay" | "cv";

const EASE = [0.23, 1, 0.32, 1] as const;

export function HomeHero({
  noteCount,
  domainCounts,
  featuredNotes,
  repoCount,
  totalStars,
  relayReachable,
  topRepos,
}: {
  noteCount: number;
  domainCounts: { ai: number; exam: number; math: number };
  featuredNotes: FeaturedNotePreview[];
  repoCount: number;
  totalStars: number;
  relayReachable: boolean;
  topRepos: TopRepoPreview[];
}) {
  const reduce = useReducedMotion();
  const { locale, t } = useLanguage();
  const [activePortal, setActivePortal] = useState<PortalId>("blog");
  const english = locale === "en";

  const portals: Array<{
    id: PortalId;
    num: string;
    href: string;
    title: string;
    sub: string;
    meta: string;
  }> = [
    {
      id: "blog",
      num: "01",
      href: "/blog",
      title: t("home.knowledge"),
      sub: t("home.knowledgeSub"),
      meta: `${noteCount} ${t("home.notesUnit")}`,
    },
    {
      id: "portfolio",
      num: "02",
      href: "/portfolio",
      title: t("home.projects"),
      sub: t("home.projectsSub"),
      meta: `★ ${totalStars} · ${repoCount}`,
    },
    {
      id: "relay",
      num: "03",
      href: "/api-relay",
      title: t("home.relay"),
      sub: t("home.relaySub"),
      meta: "tonkicapi.xyz",
    },
    {
      id: "cv",
      num: "04",
      href: "/cv",
      title: t("home.cv"),
      sub: t("home.cvSub"),
      meta: "A4 / PDF",
    },
  ];

  const activeInfo = portals.find((p) => p.id === activePortal) ?? portals[0];

  return (
    <section className="monograph-home" aria-label={t("home.landing")}>
      <div className="monograph-spread">
        <div className="monograph-left">
          <div className="monograph-kicker">
            <span>00 — ARCHIVAL INDEX</span>
            <span>GO · PYTHON · JAVA · AI INFRA</span>
          </div>

          <h1 className="monograph-title">Tonkic</h1>

          <p className="monograph-lead">
            {english
              ? "AI infrastructure, multi-model API gateways, and structured engineering notes."
              : "专注于 AI 基础设施、多模型网关工程与结构化知识沉淀。"}
          </p>

          <nav className="monograph-ledger" aria-label="Primary index">
            {portals.map((item) => {
              const isSelected = activePortal === item.id;
              return (
                <Link
                  className={`ledger-entry ${isSelected ? "selected" : ""}`}
                  href={item.href}
                  key={item.id}
                  onFocus={() => setActivePortal(item.id)}
                  onMouseEnter={() => setActivePortal(item.id)}
                >
                  <span className="ledger-num">{item.num}</span>
                  <span className="ledger-body">
                    <strong>{item.title}</strong>
                    <small>{item.sub}</small>
                  </span>
                  <span className="ledger-meta">
                    {item.id === "relay" ? (
                      <i className={`ledger-dot ${relayReachable ? "online" : "offline"}`} aria-hidden="true" />
                    ) : null}
                    <em>{item.meta}</em>
                    <span className="ledger-arrow" aria-hidden="true">↗</span>
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        <aside className="monograph-specimen" aria-label="Section telemetry">
          <div className="specimen-plate">
            <header className="specimen-bar">
              <span>TELEMETRY / {activeInfo.num}</span>
              <Link className="specimen-jump" href={activeInfo.href}>
                {activeInfo.title} ↗
              </Link>
            </header>

            <motion.div
              className="specimen-stage"
              key={activePortal}
              initial={reduce ? false : { opacity: 0, transform: "translateY(4px)" }}
              animate={{ opacity: 1, transform: "translateY(0px)" }}
              transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
            >
              {activePortal === "blog" ? (
                <div className="specimen-archive">
                  <div className="specimen-domain-bars">
                    <div className="specimen-domain-row">
                      <div>
                        <span>{english ? "CS & AI Architecture" : "计算机与 AI 架构"}</span>
                        <em>{domainCounts.ai}</em>
                      </div>
                      <div className="specimen-bar-track">
                        <div className="specimen-bar-fill" style={{ width: `${Math.round((domainCounts.ai / Math.max(noteCount, 1)) * 100)}%` }} />
                      </div>
                    </div>
                    <div className="specimen-domain-row">
                      <div>
                        <span>{english ? "Systems & 408 Core" : "操作系统 · 网络 · 数据结构"}</span>
                        <em>{domainCounts.exam}</em>
                      </div>
                      <div className="specimen-bar-track">
                        <div className="specimen-bar-fill jade" style={{ width: `${Math.max(14, Math.round((domainCounts.exam / Math.max(noteCount, 1)) * 100))}%` }} />
                      </div>
                    </div>
                    <div className="specimen-domain-row">
                      <div>
                        <span>{english ? "Mathematics" : "概率论 · 线性代数 · 微分"}</span>
                        <em>{domainCounts.math}</em>
                      </div>
                      <div className="specimen-bar-track">
                        <div className="specimen-bar-fill ochre" style={{ width: `${Math.max(8, Math.round((domainCounts.math / Math.max(noteCount, 1)) * 100))}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="specimen-note-list">
                    {featuredNotes.map((note) => (
                      <Link className="specimen-note-link" href={note.href} key={note.href}>
                        <strong>{note.title}</strong>
                        <span>{note.topic} ↗</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {activePortal === "portfolio" ? (
                <div className="specimen-repos">
                  {topRepos.map((repo, idx) => {
                    const maxStars = Math.max(topRepos[0]?.stars ?? 1, 1);
                    const pct = Math.max(8, Math.round((repo.stars / maxStars) * 100));
                    return (
                      <Link className="specimen-repo-row" href="/portfolio" key={repo.name}>
                        <div className="specimen-repo-top">
                          <span>0{idx + 1} · {repo.name}</span>
                          <em>★ {repo.stars}</em>
                        </div>
                        <div className="specimen-bar-track">
                          <div className="specimen-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : null}

              {activePortal === "relay" ? (
                <Link className="specimen-terminal" href="/api-relay">
                  <div className="specimen-term-line">
                    <span className="term-prompt">$</span>
                    <code>curl -I https://tonkicapi.xyz/api/status</code>
                  </div>
                  <div className="specimen-term-output">
                    <p>
                      <span>STATUS</span>
                      <strong className={relayReachable ? "ok" : "err"}>
                        {relayReachable ? "● 200 OPERATIONAL" : "● UNREACHABLE"}
                      </strong>
                    </p>
                    <p>
                      <span>PROTOCOLS</span>
                      <strong>OpenAI · Responses · Codex · SSE</strong>
                    </p>
                    <p>
                      <span>30D VOLUME</span>
                      <strong>136K+ reqs · 11.82B tokens</strong>
                    </p>
                  </div>
                </Link>
              ) : null}

              {activePortal === "cv" ? (
                <Link className="specimen-cv-sheet" href="/cv">
                  <div className="specimen-cv-row">
                    <span>2025 – 2028</span>
                    <strong>{english ? "SCNU · M.Eng. in AI" : "华南师范大学 · 人工智能硕士"}</strong>
                  </div>
                  <div className="specimen-cv-row">
                    <span>2024.06 – 10</span>
                    <strong>{english ? "China DataCom · Backend Intern" : "中数通信息 · 后端开发实习生"}</strong>
                  </div>
                  <div className="specimen-cv-row">
                    <span>2021 – 2025</span>
                    <strong>{english ? "SCAU · B.Eng. Data Science" : "华南农业大学 · 数据科学本科"}</strong>
                  </div>
                  <div className="specimen-cv-stack">Go · Java · Python · Spring Boot · MySQL · Docker · Linux</div>
                </Link>
              ) : null}
            </motion.div>
          </div>
        </aside>
      </div>
    </section>
  );
}
