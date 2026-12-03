"use client";

import { useEffect, useState } from "react";
import relaySnapshotData from "@/data/relay-snapshot.json";
import { siteProfile } from "@/data/site-config";
import { PageHero } from "@/components/PageHero";
import { useLanguage } from "@/components/LanguageProvider";
import type { Locale } from "@/i18n/config";
import type { MessagePath } from "@/i18n/messages";

type RelaySnapshot = {
  health: {
    reachable: boolean;
    checkedAt: string;
    lastSuccessAt: string | null;
    detail: string;
  };
};

type RelayHealth = {
  label: string;
  timeLabel: string;
  tone: "checking" | "offline" | "online";
};

const relaySnapshot = relaySnapshotData as RelaySnapshot;
const relayOrigin = siteProfile.publicRelayUrl.replace(/\/$/, "");
const liveHealthUrl = `${relayOrigin}${siteProfile.relayHealthPath}`;
const sampleCurl = `curl -i ${liveHealthUrl}`;

const formatCheckedAt = (value: string | null, locale: Locale, fallback: string) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-US", {
    timeZone: "Asia/Shanghai",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
};

const buildSnapshotHealth = (locale: Locale, t: (path: MessagePath) => string): RelayHealth => {
  if (relaySnapshot.health.reachable) {
    return {
      label: t("relay.onlineSnapshot"),
      timeLabel: formatCheckedAt(relaySnapshot.health.checkedAt, locale, t("relay.noSuccess")),
      tone: "online",
    };
  }

  return {
    label: t("relay.offline"),
    timeLabel: formatCheckedAt(relaySnapshot.health.lastSuccessAt, locale, t("relay.noSuccess")),
    tone: "offline",
  };
};

export function ApiRelayDashboard() {
  const { locale, t } = useLanguage();
  const english = locale === "en";
  const [liveHealth, setLiveHealth] = useState<RelayHealth | null>(null);
  const [copiedKey, setCopiedKey] = useState<"url" | "curl" | null>(null);

  useEffect(() => {
    if (!siteProfile.relayBrowserProbeEnabled) {
      setLiveHealth(null);
      return;
    }

    if (window.location.protocol === "https:" && liveHealthUrl.startsWith("http://")) {
      return;
    }

    let active = true;
    let currentController: AbortController | null = null;

    const probe = async () => {
      currentController?.abort();
      const controller = new AbortController();
      currentController = controller;
      const timeout = window.setTimeout(() => controller.abort(), 5000);

      try {
        const response = await fetch(liveHealthUrl, {
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = (await response.json()) as { success?: boolean };
        if (payload.success === false) throw new Error("status failed");
        if (active) {
          setLiveHealth({
            label: t("relay.liveOnline"),
            timeLabel: t("relay.justProbed"),
            tone: "online",
          });
        }
      } catch {
        // Keep snapshot state
      } finally {
        window.clearTimeout(timeout);
      }
    };

    void probe();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void probe();
    }, 60000);

    return () => {
      active = false;
      currentController?.abort();
      window.clearInterval(interval);
    };
  }, [locale, t]);

  const health = liveHealth ?? buildSnapshotHealth(locale, t);

  const copyValue = async (value: string, key: "url" | "curl") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1400);
    } catch {
      // Ignore clipboard failure
    }
  };

  const protocols = [
    { name: "OpenAI Chat Completions", route: "POST /v1/chat/completions", mode: "JSON / SSE" },
    { name: "OpenAI Responses & Codex", route: "POST /v1/responses", mode: "SSE / Tool Call" },
    { name: "Anthropic Messages Relay", route: "POST /v1/messages", mode: "Protocol Adapter" },
    { name: "Realtime & Stream Multiplex", route: "WSS / SSE", mode: "Chunked Relay" },
  ];

  return (
    <div className="page-stack">
      <PageHero
        eyebrow="03 — Gateway Telemetry"
        title={
          <>
            <span data-lang="zh">API 中转</span>
            <span data-lang="en">API Relay</span>
          </>
        }
        outline="GATEWAY"
      />

      <section className="relay-instrument-plate" aria-label="Gateway instrument console">
        <header className="relay-console-bar">
          <span className="relay-console-id">NODE // GO-GATEWAY-01 · GET {siteProfile.relayHealthPath}</span>
          <div aria-live="polite" className={`relay-health ${health.tone}`} role="status">
            <span className="relay-health-dot" aria-hidden="true" />
            <strong>{health.label}</strong>
            <small>{health.timeLabel}</small>
          </div>
        </header>

        <div className="relay-metrics-deck">
          <div className="relay-metric-cell">
            <span>{english ? "30D REQUESTS" : "近 30 日请求量"}</span>
            <strong>136,034</strong>
          </div>
          <div className="relay-metric-cell">
            <span>{english ? "30D TOKEN VOLUME" : "近 30 日 Token 吞吐"}</span>
            <strong>11.82B</strong>
          </div>
          <div className="relay-metric-cell">
            <span>{english ? "STATUS PROBE" : "探针状态"}</span>
            <strong className={health.tone === "online" ? "probe-ok" : "probe-warn"}>
              {health.tone === "online" ? "200 OK" : "OFFLINE"}
            </strong>
          </div>
        </div>

        <div className="relay-console-grid">
          <div className="relay-protocol-panel">
            <div className="relay-subhead">{english ? "PROTOCOL MATRIX" : "兼容协议矩阵"}</div>
            <div className="relay-protocol-list">
              {protocols.map((item) => (
                <div className="relay-protocol-row" key={item.name}>
                  <span className="relay-proto-name">
                    <i aria-hidden="true" />
                    {item.name}
                  </span>
                  <code>{item.route}</code>
                  <small>{item.mode}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="relay-access-panel">
            <div className="relay-subhead">{english ? "QUICK ACCESS" : "接入端点"}</div>

            <button
              className="relay-copy-box"
              onClick={() => copyValue(`${relayOrigin}/v1`, "url")}
              type="button"
            >
              <div>
                <span>BASE URL</span>
                <code>{relayOrigin}/v1</code>
              </div>
              <em>{copiedKey === "url" ? t("relay.copiedUrl") : t("blog.copy")}</em>
            </button>

            <button
              className="relay-copy-box"
              onClick={() => copyValue(sampleCurl, "curl")}
              type="button"
            >
              <div>
                <span>CURL PROBE</span>
                <code>{sampleCurl}</code>
              </div>
              <em>{copiedKey === "curl" ? t("relay.copiedUrl") : t("blog.copy")}</em>
            </button>

            <a className="relay-launch" href={siteProfile.publicRelayUrl} target="_blank" rel="noreferrer">
              <span className="relay-launch-copy">
                <strong>{t("relay.open")}</strong>
              </span>
              <span className="relay-launch-arrow" aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
