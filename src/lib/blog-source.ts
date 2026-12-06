import { loader } from "fumadocs-core/source";
import type { MetaData, Source } from "fumadocs-core/source";
import { blogEntries, type ContentEntry } from "@/data/site";
import { cleanBlogSummary, formatTopicLabel, toVirtualBlogPath } from "@/lib/topic-labels";
import type { CompactBlogGraphData, GraphDomain } from "@/lib/blog-types";

export { formatTopicLabel };
export type { CompactBlogGraphData, GraphDomain };

export type BlogPageData = ContentEntry & {
  description: string;
};

const stripNumericPrefixes = (filePath: string) =>
  filePath
    .split("/")
    .map((segment) => segment.replace(/^\d+[_-]/, ""))
    .join("/");

const normalizeVaultPath = (value: string) =>
  value
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .split("/")
    .filter(Boolean)
    .join("/")
    .replace(/(?:\.md)+$/i, ".md");

const blogFiles = blogEntries.map((entry) => {
  const summary = cleanBlogSummary(entry.summary);
  const formattedTags = entry.tags?.map(formatTopicLabel);
  const virtualPath = toVirtualBlogPath(entry.slug, entry.sourcePath);
  return {
    type: "page" as const,
    path: virtualPath,
    absolutePath: virtualPath,
    slugs: [entry.slug],
    data: {
      ...entry,
      tags: formattedTags,
      summary,
      title: entry.title,
      description: summary,
    },
  };
});

const blogSourceConfig = {
  files: blogFiles,
} satisfies Source<{
  pageData: BlogPageData;
  metaData: MetaData;
}>;

export const blogSource = loader<{
  pageData: BlogPageData;
  metaData: MetaData;
}>({
  baseUrl: "/blog",
  source: blogSourceConfig,
});

export const blogPages = blogSource.getPages();

export const blogPageIndexBySlug = new Map<string, number>(
  blogPages.map((page, index) => [page.slugs[0], index]),
);

export const blogListEntries = blogPages.map(({ data }) => {
  const { content: _content, ...entry } = data;
  return entry;
});

const FEATURED_TITLE_PRIORITY = [
  "transformer",
  "attention mask",
  "rmsnorm",
  "actor-critic",
];

export const curatedBlogEntries = (() => {
  const valid = blogListEntries.filter(
    (entry) =>
      entry.summary &&
      entry.summary.length > 28 &&
      !/待整理|测试|todo|草稿|期刊含金量|国际学术期刊|索引与参考|^组成$/i.test(entry.title),
  );

  const picked: typeof blogListEntries = [];
  const used = new Set<string>();
  const topicQuota = new Map<string, number>();

  const tryPick = (item: (typeof blogListEntries)[number], maxPerTopic = 2) => {
    if (used.has(item.slug)) return false;
    const topicKey = item.tags?.slice(0, 3).join("/") ?? "misc";
    const count = topicQuota.get(topicKey) ?? 0;
    if (count >= maxPerTopic) return false;
    picked.push(item);
    used.add(item.slug);
    topicQuota.set(topicKey, count + 1);
    return true;
  };

  for (const target of FEATURED_TITLE_PRIORITY) {
    const match = valid.find((item) => item.title.toLowerCase() === target);
    if (match) tryPick(match, 2);
  }

  for (const item of valid) {
    if (picked.length >= 8) break;
    tryPick(item, 1);
  }

  for (const item of valid) {
    if (picked.length >= 8) break;
    tryPick(item, 2);
  }

  return picked;
})();

const buildBlogLinkIndex = () => {
  const map: Record<string, string> = {};
  const basenameCounts = new Map<string, number>();

  for (const entry of blogListEntries) {
    if (!entry.sourcePath) continue;
    const normalized = entry.sourcePath.replace(/\\/g, "/");
    const base = normalized.split("/").pop()?.toLowerCase();
    if (base) basenameCounts.set(base, (basenameCounts.get(base) ?? 0) + 1);
  }

  for (const entry of blogListEntries) {
    if (!entry.sourcePath) continue;
    const normalized = entry.sourcePath.replace(/\\/g, "/");
    const lower = normalized.toLowerCase();
    const stripped = stripNumericPrefixes(normalized).toLowerCase();
    const base = lower.split("/").pop();

    map[normalized] = entry.href;
    map[lower] = entry.href;
    if (!map[stripped]) map[stripped] = entry.href;
    if (base && basenameCounts.get(base) === 1) {
      map[`basename:${base}`] = entry.href;
    }
  }

  return map;
};

const blogLinkIndex = buildBlogLinkIndex();

const resolveSingleVaultHref = (href: string, sourcePath?: string): string | null => {
  if (/^(https?:|mailto:|tel:|#|data:)/.test(href)) return null;

  const [pathWithMaybeHash, rawHash = ""] = href.split("#");
  const [pathOnly] = pathWithMaybeHash.split("?");

  try {
    const decoded = decodeURI(pathOnly);
    const segments = decoded.startsWith("/") ? [] : sourcePath?.split("/").slice(0, -1) ?? [];

    for (const part of decoded.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") segments.pop();
      else segments.push(part);
    }

    const joined = normalizeVaultPath(segments.join("/"));
    if (!joined) return null;
    const withExt = joined.toLowerCase().endsWith(".md") ? joined : `${joined}.md`;
    const lower = withExt.toLowerCase();
    const stripped = stripNumericPrefixes(withExt).toLowerCase();
    const base = lower.split("/").pop();

    const target =
      blogLinkIndex[withExt] ??
      blogLinkIndex[lower] ??
      blogLinkIndex[stripped] ??
      (base ? blogLinkIndex[`basename:${base}`] : undefined);

    if (!target) return null;

    let decodedHash = rawHash;
    try {
      decodedHash = decodeURIComponent(rawHash);
    } catch {
      decodedHash = rawHash;
    }

    const headingSlug = decodedHash
      ? `#${decodedHash
          .normalize("NFKC")
          .toLocaleLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, "-")
          .replace(/^-+|-+$/g, "")}`
      : "";

    const normalizedTarget = target.endsWith("/") ? target : `${target}/`;
    return `${normalizedTarget}${headingSlug}`;
  } catch {
    return null;
  }
};

export const buildEntryLinkMap = (content?: string, sourcePath?: string): Record<string, string> | undefined => {
  if (!content) return undefined;
  const result: Record<string, string> = {};
  let count = 0;

  for (const match of content.matchAll(/(?<!!)\[[^\]]*]\(((?:[^()\n]|\([^()\n]*\))+)\)/g)) {
    const rawHref = match[1];
    if (result[rawHref]) continue;
    const resolved = resolveSingleVaultHref(rawHref, sourcePath);
    if (resolved) {
      result[rawHref] = resolved;
      count += 1;
    }
  }

  return count > 0 ? result : undefined;
};

const classifyDomainIndex = (root?: string): 0 | 1 | 2 => {
  if (root === "考研") return 1;
  if (root === "数学") return 2;
  return 0;
};

const buildCompactBlogGraph = (): CompactBlogGraphData => {
  const hubs: CompactBlogGraphData["hubs"] = [];
  const hubIndexByKey = new Map<string, number>();
  const notes: CompactBlogGraphData["notes"] = [];
  const noteIndexByHref = new Map<string, number>();

  for (const page of blogPages) {
    const entry = page.data;
    const rawParts = (entry.sourcePath?.replace(/\\/g, "/").split("/") ?? []).slice(0, -1);
    const domainIndex = classifyDomainIndex(rawParts[0]);
    let subLabel =
      rawParts[1] === "人工智能" && rawParts[2]
        ? formatTopicLabel(rawParts[2])
        : formatTopicLabel(rawParts[1] ?? rawParts[0] ?? "综合");

    if (["前端", "硬件", "技术博客", "开源项目", "索引与参考", "项目实战", "英语"].includes(subLabel)) {
      subLabel = domainIndex === 1 ? "公共课" : "工程实践";
    }
    if (domainIndex === 1 && subLabel === "线性代数") {
      subLabel = "考研线代";
    }

    const hubKey = `${domainIndex}:${subLabel}`;
    let hubIdx = hubIndexByKey.get(hubKey);
    if (hubIdx === undefined) {
      hubIdx = hubs.length;
      hubIndexByKey.set(hubKey, hubIdx);
      hubs.push([subLabel, domainIndex, 1]);
    } else {
      hubs[hubIdx][2] += 1;
    }

    const noteIdx = notes.length;
    const normalizedHref = entry.href.endsWith("/") ? entry.href : `${entry.href}/`;
    noteIndexByHref.set(normalizedHref, noteIdx);
    notes.push([entry.slug, entry.title, hubIdx, 1]);
  }

  const seenRefs = new Set<string>();
  const refs: CompactBlogGraphData["refs"] = [];

  for (let i = 0; i < blogPages.length; i += 1) {
    const entry = blogPages[i].data;
    if (!entry.content) continue;
    for (const match of entry.content.matchAll(/(?<!!)\[[^\]]*]\(((?:[^()\n]|\([^()\n]*\))+)\)/g)) {
      const resolved = resolveSingleVaultHref(match[1], entry.sourcePath);
      if (!resolved) continue;
      const baseHref = resolved.split("#")[0];
      const targetIdx = noteIndexByHref.get(baseHref);
      if (targetIdx === undefined || targetIdx === i) continue;
      const a = i < targetIdx ? i : targetIdx;
      const b = i < targetIdx ? targetIdx : i;
      const key = `${a}:${b}`;
      if (seenRefs.has(key)) continue;
      seenRefs.add(key);
      refs.push([a, b]);
      notes[i][3] += 1;
      notes[targetIdx][3] += 1;
    }
  }

  return { hubs, notes, refs };
};

export const compactBlogGraphData = buildCompactBlogGraph();
