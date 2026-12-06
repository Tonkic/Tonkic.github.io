"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import rawBlogTree from "@/data/blog-tree.generated.json";
import type { CompactSearchTuple, CompactTreeNode } from "@/lib/blog-types";
import { useLanguage } from "@/components/LanguageProvider";

type ParsedPage = {
  kind: "page";
  name: string;
  slug: string;
  href: string;
};

type ParsedFolder = {
  kind: "folder";
  id: string;
  name: string;
  count: number;
  index?: ParsedPage;
  children: ParsedNode[];
};

type ParsedNode = ParsedPage | ParsedFolder;

type IndexedSearchItem = {
  slug: string;
  href: string;
  title: string;
  tags: string;
  titleLower: string;
  haystack: string;
};

const EMPTY_SET = new Set<string>();

const extractActiveSlug = (pathname: string) => {
  const trimmed = pathname.replace(/^\/blog\/?/, "").replace(/\/+$/, "");
  return trimmed || "";
};

const parseTreeOnce = (rawNodes: CompactTreeNode[]) => {
  const slugToAncestors = new Map<string, Set<string>>();
  const fallbackSearch: IndexedSearchItem[] = [];

  const registerSlug = (slug: string, name: string, ancestorIds: string[], ancestorNames: string[]) => {
    slugToAncestors.set(slug, new Set(ancestorIds));
    const tags = ancestorNames.join(" / ");
    fallbackSearch.push({
      slug,
      href: `/blog/${slug}/`,
      title: name,
      tags,
      titleLower: `${name} ${slug}`.toLocaleLowerCase(),
      haystack: `${name} ${slug} ${tags}`.toLocaleLowerCase(),
    });
  };

  const build = (nodes: CompactTreeNode[], ancestorIds: string[], ancestorNames: string[]): { items: ParsedNode[]; total: number } => {
    const items: ParsedNode[] = [];
    let total = 0;

    for (let i = 0; i < nodes.length; i += 1) {
      const tuple = nodes[i];
      if (!Array.isArray(tuple[1])) {
        const [name, slug] = tuple as [string, string];
        items.push({ kind: "page", name, slug, href: `/blog/${slug}/` });
        registerSlug(slug, name, ancestorIds, ancestorNames);
        total += 1;
      } else {
        const [name, rawChildren, indexSlug, indexName] = tuple as [string, CompactTreeNode[], string?, string?];
        const id = ancestorIds.length ? `${ancestorIds[ancestorIds.length - 1]}/${name}` : name;
        const nextIds = [...ancestorIds, id];
        const nextNames = [...ancestorNames, name];
        const childResult = build(rawChildren, nextIds, nextNames);
        let indexPage: ParsedPage | undefined;
        let folderCount = childResult.total;
        if (indexSlug) {
          const resolvedName = indexName || name;
          indexPage = { kind: "page", name: resolvedName, slug: indexSlug, href: `/blog/${indexSlug}/` };
          registerSlug(indexSlug, resolvedName, nextIds, nextNames);
          folderCount += 1;
        }
        items.push({
          kind: "folder",
          id,
          name,
          count: folderCount,
          index: indexPage,
          children: childResult.items,
        });
        total += folderCount;
      }
    }

    return { items, total };
  };

  const { items, total } = build(rawNodes, [], []);
  return { rootNodes: items, totalNotes: total, slugToAncestors, fallbackSearch };
};

const { rootNodes: PARSED_TREE, totalNotes: TOTAL_NOTES, slugToAncestors: SLUG_TO_ANCESTORS, fallbackSearch: FALLBACK_SEARCH } =
  parseTreeOnce(rawBlogTree as CompactTreeNode[]);

let cachedSearchIndex: IndexedSearchItem[] | null = null;
let searchIndexPromise: Promise<IndexedSearchItem[]> | null = null;

function loadSearchIndex(): Promise<IndexedSearchItem[]> {
  if (cachedSearchIndex) return Promise.resolve(cachedSearchIndex);
  if (searchIndexPromise) return searchIndexPromise;

  searchIndexPromise = fetch("/blog-search.json")
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<CompactSearchTuple[]>;
    })
    .then((tuples) => {
      const indexed = tuples.map(([slug, title, summary, tags, fileStem]) => ({
        slug,
        href: `/blog/${slug}/`,
        title,
        tags,
        titleLower: `${title} ${fileStem ?? ""} ${slug}`.toLocaleLowerCase(),
        haystack: `${title} ${fileStem ?? ""} ${slug} ${summary} ${tags}`.toLocaleLowerCase(),
      }));
      cachedSearchIndex = indexed;
      return indexed;
    })
    .catch(() => {
      searchIndexPromise = null;
      return FALLBACK_SEARCH;
    });

  return searchIndexPromise;
}

const TreePage = memo(function TreePage({
  node,
  active,
  depth,
  unnamed,
}: {
  node: ParsedPage;
  active: boolean;
  depth: number;
  unnamed: string;
}) {
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`blog-tree-link ${active ? "active" : ""}`}
      href={node.href}
      prefetch={false}
    >
      <span className="blog-tree-marker" aria-hidden="true">{active ? "●" : "·"}</span>
      <span style={{ paddingInlineStart: `${depth * 10}px` }}>{node.name || unnamed}</span>
    </Link>
  );
});

const TreeFolder = memo(function TreeFolder({
  node,
  activeSlug,
  activeAncestors,
  depth,
  unnamed,
}: {
  node: ParsedFolder;
  activeSlug: string;
  activeAncestors: Set<string>;
  depth: number;
  unnamed: string;
}) {
  const hasActiveDescendant = activeAncestors.has(node.id);
  const [open, setOpen] = useState(depth < 1 || hasActiveDescendant);

  useEffect(() => {
    if (hasActiveDescendant) setOpen(true);
  }, [hasActiveDescendant]);

  const folderLabel = node.name || unnamed;
  const indexLabel = node.index?.name || "";
  const showIndexItem = Boolean(
    node.index &&
      (node.index.slug === activeSlug ||
        (indexLabel !== folderLabel && indexLabel !== `${folderLabel}笔记`)),
  );

  return (
    <div className="blog-tree-folder" style={{ "--tree-depth": depth } as CSSProperties}>
      <button
        aria-expanded={open}
        className="blog-tree-folder-button"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <span className="blog-tree-chevron" aria-hidden="true">{open ? "−" : "+"}</span>
        <span>{folderLabel}</span>
        <small>{node.count}</small>
      </button>
      {open ? (
        <div className="blog-tree-children">
          {showIndexItem && node.index ? (
            <TreePage active={node.index.slug === activeSlug} depth={depth + 1} node={node.index} unnamed={unnamed} />
          ) : null}
          {node.children.map((child) =>
            child.kind === "page" ? (
              <TreePage
                active={child.slug === activeSlug}
                depth={depth + 1}
                key={child.slug}
                node={child}
                unnamed={unnamed}
              />
            ) : (
              <TreeFolder
                activeAncestors={activeAncestors.has(child.id) ? activeAncestors : EMPTY_SET}
                activeSlug={activeAncestors.has(child.id) ? activeSlug : ""}
                depth={depth + 1}
                key={child.id}
                node={child}
                unnamed={unnamed}
              />
            ),
          )}
        </div>
      ) : null}
    </div>
  );
});

const TreeList = memo(function TreeList({
  activeSlug,
  activeAncestors,
  unnamed,
}: {
  activeSlug: string;
  activeAncestors: Set<string>;
  unnamed: string;
}) {
  return (
    <div className="blog-tree">
      {PARSED_TREE.map((node) =>
        node.kind === "page" ? (
          <TreePage
            active={node.slug === activeSlug}
            depth={0}
            key={node.slug}
            node={node}
            unnamed={unnamed}
          />
        ) : (
          <TreeFolder
            activeAncestors={activeAncestors.has(node.id) ? activeAncestors : EMPTY_SET}
            activeSlug={activeAncestors.has(node.id) ? activeSlug : ""}
            depth={0}
            key={node.id}
            node={node}
            unnamed={unnamed}
          />
        ),
      )}
    </div>
  );
});

export function BlogSidebar() {
  const pathname = usePathname() ?? "/blog/";
  const { locale, t } = useLanguage();
  const activeSlug = extractActiveSlug(pathname);
  const activeAncestors = SLUG_TO_ANCESTORS.get(activeSlug) ?? EMPTY_SET;

  const [query, setQuery] = useState("");
  const [searchIndex, setSearchIndex] = useState<IndexedSearchItem[]>(() => cachedSearchIndex ?? FALLBACK_SEARCH);
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const mobileDetailsRef = useRef<HTMLDetailsElement>(null);

  const ensureSearchIndex = useCallback(() => {
    if (cachedSearchIndex) return;
    void loadSearchIndex().then((items) => {
      setSearchIndex(items);
    });
  }, []);

  const deferredQuery = useDeferredValue(query.trim().toLocaleLowerCase());
  const searchResults = useMemo(() => {
    if (!deferredQuery) return [];
    const titleMatches: IndexedSearchItem[] = [];
    const bodyMatches: IndexedSearchItem[] = [];
    for (let i = 0; i < searchIndex.length; i += 1) {
      const item = searchIndex[i];
      if (item.titleLower.includes(deferredQuery)) {
        titleMatches.push(item);
        if (titleMatches.length >= 50) break;
      } else if (titleMatches.length + bodyMatches.length < 50 && item.haystack.includes(deferredQuery)) {
        bodyMatches.push(item);
      }
    }
    return titleMatches.length >= 50 ? titleMatches : [...titleMatches, ...bodyMatches].slice(0, 50);
  }, [deferredQuery, searchIndex]);

  useEffect(() => {
    setMobileOpen(false);
    if (mobileDetailsRef.current) {
      mobileDetailsRef.current.open = false;
    }
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        ensureSearchIndex();
        if (window.matchMedia("(max-width: 860px)").matches) {
          setMobileOpen(true);
          if (mobileDetailsRef.current) mobileDetailsRef.current.open = true;
          window.requestAnimationFrame(() => mobileInputRef.current?.focus());
        } else {
          desktopInputRef.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ensureSearchIndex]);

  const unnamed = t("blog.unnamed");

  const renderContent = (mobile = false): ReactNode => {
    const inputId = mobile ? "blog-search-mobile" : "blog-search-desktop";
    return (
      <>
        {!mobile ? (
          <div className="blog-sidebar-head">
            <Link className="blog-sidebar-root-link" href="/blog/" prefetch={false}>
              {locale === "zh" ? "目录索引" : "INDEX"}
            </Link>
          </div>
        ) : null}
        <div className="blog-sidebar-search">
          <label className="sr-only" htmlFor={inputId}>{t("blog.searchLabel")}</label>
          <input
            id={inputId}
            ref={mobile ? mobileInputRef : desktopInputRef}
            value={query}
            onFocus={ensureSearchIndex}
            onChange={(event) => {
              ensureSearchIndex();
              setQuery(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                if (query) setQuery("");
                else event.currentTarget.blur();
              }
            }}
            type="search"
            placeholder={t("blog.searchPlaceholder")}
          />
          {query ? (
            <button
              aria-label={locale === "zh" ? "清空搜索" : "Clear search"}
              className="blog-search-clear"
              onClick={() => setQuery("")}
              type="button"
            >
              ×
            </button>
          ) : (
            <kbd aria-hidden="true">⌘K</kbd>
          )}
        </div>
        <div className="blog-sidebar-tree">
          {deferredQuery ? (
            searchResults.length ? (
              <div className="blog-search-results">
                {searchResults.map((entry) => (
                  <Link
                    className={`blog-search-result ${activeSlug === entry.slug ? "active" : ""}`}
                    href={entry.href}
                    key={entry.slug}
                    prefetch={false}
                  >
                    <strong>{entry.title}</strong>
                    <small>{entry.tags || "Blog"}</small>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="blog-sidebar-empty">{t("blog.noResults")}</p>
            )
          ) : (
            <TreeList activeAncestors={activeAncestors} activeSlug={activeSlug} unnamed={unnamed} />
          )}
        </div>
      </>
    );
  };

  return (
    <>
      <aside className="blog-sidebar" aria-label={t("blog.directory")}>
        {renderContent(false)}
      </aside>
      <details
        className="blog-sidebar-mobile"
        onToggle={(event) => setMobileOpen(event.currentTarget.open)}
        ref={mobileDetailsRef}
      >
        <summary>
          <span aria-hidden="true">☰</span>
          <strong>{t("blog.mobileTitle")}</strong>
          <small>{TOTAL_NOTES} {t("blog.noteCount")}</small>
        </summary>
        {mobileOpen ? <div className="blog-sidebar-mobile-content">{renderContent(true)}</div> : null}
      </details>
    </>
  );
}
