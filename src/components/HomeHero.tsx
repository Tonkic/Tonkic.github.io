"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "@/components/LanguageProvider";

type TopRepoPreview = {
  name: string;
  stars: number;
  language: string;
  summaryZh: string;
  summaryEn: string;
  htmlUrl: string;
};

type FeaturedNotePreview = {
  title: string;
  href: string;
  topic: string;
};

const EASE = [0.22, 1, 0.36, 1] as const;

const LANG_COLORS: Record<string, string> = {
  Go: "#007d9c",
  Python: "#3572A5",
  TypeScript: "#2b6cb0",
  JavaScript: "#b7791f",
  Java: "#b04b2f",
  Rust: "#a34828",
  Markdown: "#5e5952",
};

const STACK_TAGS = [
  "Go",
  "Python",
  "Java · Spring Boot",
  "TypeScript · Next.js",
  "LLM API Gateway",
  "MySQL · Docker · Linux",
];

export function HomeHero({
  noteCount,
  domainCounts,
  featuredNotes,
  repoCount,
  totalStars,
  relayReachable,
  relayOrigin,
  topRepos,
  email,
  githubUrl,
}: {
  noteCount: number;
  domainCounts: { ai: number; exam: number; math: number };
  featuredNotes: FeaturedNotePreview[];
  repoCount: number;
  totalStars: number;
  relayReachable: boolean;
  relayOrigin: string;
  topRepos: TopRepoPreview[];
  email: string;
  githubUrl: string;
}) {
  const reduce = useReducedMotion();
  const { locale, t } = useLanguage();
  const english = locale === "en";
  const [copiedTarget, setCopiedTarget] = useState<"email" | "curl" | null>(null);

  const probeCmd = `curl -i ${relayOrigin}/api/status`;

  const copyToClipboard = async (value: string, target: "email" | "curl") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget((prev) => (prev === target ? null : prev)), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const totalDomainNotes = Math.max(domainCounts.ai + domainCounts.exam + domainCounts.math, 1);
  const aiPct = Math.round((domainCounts.ai / totalDomainNotes) * 100);
  const examPct = Math.max(12, Math.round((domainCounts.exam / totalDomainNotes) * 100));
  const mathPct = Math.max(6, 100 - aiPct - examPct);

  const tileMotion = (index: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.34, delay: index * 0.055, ease: EASE },
        };

  return (
    <section className="bento-home" aria-label={t("home.landing")}>
      <div className="bento-grid">
        {/* Cell 1 (7 cols): Architectural Hero & Identity */}
        <motion.article className="bento-card bento-hero-card" {...tileMotion(0)}>
          <span className="bento-reg bento-reg-tl" aria-hidden="true">+</span>
          <span className="bento-reg bento-reg-tr" aria-hidden="true">+</span>

          <div className="bento-hero-top">
            <div className="bento-status-pill">
              <span className="bento-live-dot" aria-hidden="true" />
              <span>
                {english ? "SCNU · M.Eng. in Artificial Intelligence" : "华南师范大学 · 人工智能硕士在读"}
              </span>
            </div>
            <span className="bento-geo-tag">GUANGZHOU · CN</span>
          </div>

          <div className="bento-hero-body">
            <div className="bento-title-row">
              <h1 className="bento-display-title">Tonkic</h1>
              <span className="bento-role-stamp">
                {english ? "Backend & AI Infrastructure" : "后端开发 · AI 基础设施"}
              </span>
            </div>

            <p className="bento-hero-lead">
              {english
                ? "Engineering high-concurrency multi-model LLM gateways, agent developer toolchains, and structured notes across AI, math, and computer systems."
                : "专注于高并发多模型 API 网关、Agent 研发工具链，以及人工智能、数学与计算机系统底层知识沉淀。"}
            </p>

            <ul className="bento-stack-list" aria-label={english ? "Core tech stack" : "核心技术栈"}>
              {STACK_TAGS.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          </div>

          <div className="bento-hero-actions">
            <Link className="bento-cta primary" href="/blog">
              <IconBook />
              <span>{english ? `Explore Archive (${noteCount})` : `浏览知识库 (${noteCount})`}</span>
              <IconArrowUpRight />
            </Link>

            <Link className="bento-cta" href="/cv">
              <IconFileText />
              <span>{english ? "Resume / PDF" : "个人简历 / PDF"}</span>
            </Link>

            <a className="bento-cta" href={githubUrl} target="_blank" rel="noreferrer">
              <IconGithub />
              <span>GitHub</span>
              <IconArrowUpRight />
            </a>

            <button
              aria-label={english ? `Copy email ${email}` : `复制邮箱 ${email}`}
              className="bento-cta ghost"
              onClick={() => copyToClipboard(email, "email")}
              type="button"
            >
              {copiedTarget === "email" ? <IconCheck /> : <IconMail />}
              <span aria-live="polite">
                {copiedTarget === "email" ? (english ? "Email Copied" : "已复制邮箱") : email}
              </span>
            </button>
          </div>
        </motion.article>

        {/* Cell 2 (5 cols): Anodized Dark Instrument Console (03 // Gateway Telemetry) */}
        <motion.article className="bento-card bento-plate-card" {...tileMotion(1)}>
          <header className="bento-card-head plate">
            <div className="bento-head-title">
              <IconTerminal />
              <span>{english ? "03 // API GATEWAY" : "03 // API 中转网关"}</span>
            </div>
            <span className={`bento-probe-badge ${relayReachable ? "ok" : "warn"}`}>
              <i aria-hidden="true" />
              {relayReachable ? "200 OK · ONLINE" : "SNAPSHOT"}
            </span>
          </header>

          <div className="bento-plate-kpis">
            <div className="bento-kpi">
              <span>{english ? "30D REQUESTS" : "近 30 日请求量"}</span>
              <strong>136,034</strong>
            </div>
            <div className="bento-kpi">
              <span>{english ? "30D TOKEN VOLUME" : "近 30 日 Token 吞吐"}</span>
              <strong>11.82B</strong>
            </div>
          </div>

          <button
            aria-label={english ? "Copy health probe command" : "复制状态探测命令"}
            className="bento-cmd-strip"
            onClick={() => copyToClipboard(probeCmd, "curl")}
            type="button"
          >
            <span className="bento-cmd-prompt">$</span>
            <code>{probeCmd}</code>
            <span className="bento-cmd-copy" aria-live="polite">
              {copiedTarget === "curl" ? <IconCheck /> : <IconCopy />}
              {copiedTarget === "curl" ? t("blog.copied") : t("blog.copy")}
            </span>
          </button>

          <div className="bento-proto-pills" aria-label="Supported protocols">
            <span>OpenAI Chat</span>
            <span>Responses</span>
            <span>Codex</span>
            <span>Anthropic</span>
            <span>SSE / WSS</span>
          </div>

          <Link className="bento-plate-footer" href="/api-relay">
            <span>{english ? "Open Gateway Telemetry Console" : "查看网关状态与接入控制台"}</span>
            <IconArrowUpRight />
          </Link>
        </motion.article>

        {/* Cell 3 (5 cols): 01 // Knowledge Archive & Constellation Breakdown */}
        <motion.article className="bento-card bento-archive-card" {...tileMotion(2)}>
          <header className="bento-card-head">
            <div className="bento-head-title">
              <IconBook />
              <h2>{english ? "01 // KNOWLEDGE ARCHIVE" : "01 // 知识库"}</h2>
            </div>
            <Link className="bento-head-link" href="/blog">
              <span>{english ? `${noteCount} notes · Atlas` : `${noteCount} 篇 · 星图`}</span>
              <IconArrowUpRight />
            </Link>
          </header>

          <div className="bento-spectrum" aria-label={english ? "Notes by domain" : "知识库领域分布"}>
            <div className="bento-spectrum-bar">
              <span className="seg-ai" style={{ width: `${aiPct}%` }} />
              <span className="seg-exam" style={{ width: `${examPct}%` }} />
              <span className="seg-math" style={{ width: `${mathPct}%` }} />
            </div>
            <div className="bento-spectrum-legend">
              <span>
                <i className="dot-ai" aria-hidden="true" />
                {english ? "CS & AI" : "计算机与 AI"} <b>{domainCounts.ai}</b>
              </span>
              <span>
                <i className="dot-exam" aria-hidden="true" />
                {english ? "408 & Systems" : "408 与系统"} <b>{domainCounts.exam}</b>
              </span>
              <span>
                <i className="dot-math" aria-hidden="true" />
                {english ? "Math" : "数学"} <b>{domainCounts.math}</b>
              </span>
            </div>
          </div>

          <div className="bento-note-list">
            {featuredNotes.map((note, idx) => (
              <Link className="bento-note-item" href={note.href} key={note.href}>
                <span className="bento-row-idx">0{idx + 1}</span>
                <strong>{note.title}</strong>
                <small>{note.topic}</small>
                <IconArrowUpRight />
              </Link>
            ))}
          </div>
        </motion.article>

        {/* Cell 4 (4 cols): 02 // Open Source Repositories */}
        <motion.article className="bento-card bento-repos-card" {...tileMotion(3)}>
          <header className="bento-card-head">
            <div className="bento-head-title">
              <IconGitBranch />
              <h2>{english ? "02 // OPEN SOURCE" : "02 // 开源项目"}</h2>
            </div>
            <Link className="bento-head-link" href="/portfolio">
              <span className="bento-star-total">
                <IconStar /> {totalStars} · {repoCount}
              </span>
              <IconArrowUpRight />
            </Link>
          </header>

          <div className="bento-repo-list">
            {topRepos.map((repo) => {
              const dotColor = LANG_COLORS[repo.language] ?? "#6b655c";
              return (
                <Link className="bento-repo-item" href="/portfolio" key={repo.name}>
                  <div className="bento-repo-top">
                    <span className="bento-repo-name">
                      <i style={{ background: dotColor }} aria-hidden="true" />
                      <strong>{repo.name}</strong>
                    </span>
                    <span className="bento-repo-stars">
                      <IconStar />
                      {repo.stars}
                    </span>
                  </div>
                  <p>{english ? repo.summaryEn : repo.summaryZh}</p>
                </Link>
              );
            })}
          </div>
        </motion.article>

        {/* Cell 5 (3 cols): 04 // Curriculum Vitae Timeline */}
        <motion.article className="bento-card bento-cv-card" {...tileMotion(4)}>
          <header className="bento-card-head">
            <div className="bento-head-title">
              <IconFileText />
              <h2>{english ? "04 // RESUME" : "04 // 个人简历"}</h2>
            </div>
            <Link className="bento-head-link" href="/cv">
              <span>A4 / PDF</span>
              <IconArrowUpRight />
            </Link>
          </header>

          <ol className="bento-timeline">
            <li className="current">
              <span className="bento-time">2025.09 – 2028.06</span>
              <strong>{english ? "South China Normal Univ." : "华南师范大学"}</strong>
              <small>{english ? "M.Eng. in AI · 211 / Double First-Class" : "人工智能硕士 · 211 / 双一流"}</small>
            </li>
            <li>
              <span className="bento-time">2024.06 – 2024.10</span>
              <strong>{english ? "China DataCom · Intern" : "中数通信息 · 后端实习"}</strong>
              <small>{english ? "R&D Telemetry & Task Dashboard" : "研发效能与任务编排数据大屏"}</small>
            </li>
            <li>
              <span className="bento-time">2021.09 – 2025.06</span>
              <strong>{english ? "South China Agric. Univ." : "华南农业大学"}</strong>
              <small>{english ? "B.Eng. Data Science · Double First-Class" : "数据科学本科 · 双一流"}</small>
            </li>
          </ol>

          <Link className="bento-cv-footer" href="/cv">
            <span>{english ? "Full CV & One-Page PDF" : "查阅完整简历与导出 PDF"}</span>
            <IconArrowUpRight />
          </Link>
        </motion.article>
      </div>
    </section>
  );
}

/* Crisp 1.75px stroke geometric inline SVG icons (ui-ux-pro-max: zero emoji icons) */
function IconBook() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    </svg>
  );
}

function IconTerminal() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );
}

function IconGitBranch() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="6" y1="3" x2="6" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </svg>
  );
}

function IconFileText() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

function IconGithub() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

function IconMail() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function IconCopy() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconStar() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function IconArrowUpRight() {
  return (
    <svg className="bento-arrow-svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  );
}
