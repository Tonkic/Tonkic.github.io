"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navItems, siteProfile } from "@/data/site-config";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const { t } = useLanguage();

  return (
    <div className="site-frame">
      <header className="site-header">
        <Link className="brand-mark" href="/" aria-label={`Tonkic ${t("nav.home")}`}>
          <span className="brand-stamp" aria-hidden="true" />
          <span>{siteProfile.name}</span>
        </Link>

        <nav className="site-nav" aria-label={t("nav.main")}>
          <div className="site-nav-links">
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={`nav-link ${active ? "active" : ""}`}
                  href={item.href}
                  key={item.href}
                >
                  <span className="nav-link-label">{t(item.labelKey)}</span>
                </Link>
              );
            })}
          </div>
          <LanguageToggle />
        </nav>
      </header>

      <main id="main-content">{children}</main>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} {siteProfile.name} · GUANGZHOU</span>
        <div>
          <Link href="/academic" prefetch={false}>{t("nav.academic")}</Link>
          <a href={siteProfile.github} target="_blank" rel="noreferrer">GitHub ↗</a>
          <a href={`mailto:${siteProfile.email}`}>{siteProfile.email}</a>
        </div>
      </footer>
    </div>
  );
}
