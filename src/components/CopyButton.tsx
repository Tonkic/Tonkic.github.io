"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import type { MessagePath } from "@/i18n/messages";

export function CopyButton({ value, labelKey }: { value: string; labelKey: MessagePath }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const { t } = useLanguage();

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1400);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  };

  return (
    <button onClick={handleCopy} type="button">
      {copied ? t("blog.copied") : t(labelKey)}
    </button>
  );
}
