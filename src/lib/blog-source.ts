import { loader } from "fumadocs-core/source";
import type { MetaData, Source } from "fumadocs-core/source";
import { blogEntries, type ContentEntry } from "@/data/site";

export type BlogPageData = ContentEntry & {
  description: string;
};

export type BlogSearchItem = {
  slug: string;
  title: string;
  href: string;
  summary: string;
  sourcePath?: string;
  tags?: string[];
};

const SEGMENT_DISPLAY_MAP: Record<string, string> = {
  ai编程工具: "AI 编程工具",
  java: "Java",
  python: "Python",
  "awesome-architecture": "系统架构",
  "408汇总": "408 汇总",
  metric: "评估指标",
  loss: "损失函数",
  norm: "归一化",
  attention: "Attention",
};

export const formatTopicLabel = (segment: string) => {
  const stripped = segment.replace(/^\d+[_-]/, "").trim();
  const mapped = SEGMENT_DISPLAY_MAP[stripped.toLowerCase()];
  return mapped ?? stripped;
};

const cleanSummary = (summary: string) =>
  summary.replace(/^aliases:\s*/i, "").trim();

const toVirtualPath = (entry: ContentEntry) => {
  const raw = entry.sourcePath?.replace(/\\/g, "/") ?? `${entry.slug}.md`;
  const parts = raw.split("/");
  return parts
    .map((segment, index) => {
      if (index === parts.length - 1) {
        return segment.toLowerCase() === "index.md" ? "index_.md" : segment;
      }
      if (segment.toLowerCase() === "index") return "index_";
      return formatTopicLabel(segment);
    })
    .join("/");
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
  const summary = cleanSummary(entry.summary);
  const formattedTags = entry.tags?.map(formatTopicLabel);
  return {
    type: "page" as const,
    path: toVirtualPath(entry),
    absolutePath: toVirtualPath(entry),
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
export const blogPageTree = blogSource.getPageTree();

export const blogListEntries = blogPages.map(({ data }) => {
  const { content, ...entry } = data;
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

  // Spread across distinct knowledge domains (exam / math / engineering / algorithms)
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

export const blogSearchEntries: BlogSearchItem[] = blogListEntries.map((entry) => ({
  slug: entry.slug,
  title: entry.title,
  href: entry.href,
  summary: entry.summary.slice(0, 96),
  sourcePath: entry.sourcePath,
  tags: entry.tags,
}));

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

export type GraphDomain = "ai" | "exam" | "math";

export type BlogGraphNode = {
  id: string;
  label: string;
  href?: string;
  domain: GraphDomain;
  topic: string;
  kind: "hub" | "note";
  weight: number;
};

export type BlogGraphEdge = {
  source: string;
  target: string;
  kind: "topic" | "ref";
};

export type BlogGraphData = {
  nodes: BlogGraphNode[];
  edges: BlogGraphEdge[];
};

const classifyDomain = (root?: string): GraphDomain => {
  if (root === "考研") return "exam";
  if (root === "数学") return "math";
  return "ai";
};

const buildBlogGraph = (): BlogGraphData => {
  const nodes: BlogGraphNode[] = [];
  const edges: BlogGraphEdge[] = [];
  const hubCounts = new Map<string, { id: string; label: string; domain: GraphDomain; count: number }>();
  const hrefToNodeId = new Map<string, string>();

  for (const page of blogPages) {
    const entry = page.data;
    const rawParts = (entry.sourcePath?.replace(/\\/g, "/").split("/") ?? []).slice(0, -1);
    const domain = classifyDomain(rawParts[0]);
    let subLabel =
      rawParts[1] === "人工智能" && rawParts[2]
        ? formatTopicLabel(rawParts[2])
        : formatTopicLabel(rawParts[1] ?? rawParts[0] ?? "综合");

    // Group tiny single-note miscellaneous folders into clean topic buckets
    if (["前端", "硬件", "技术博客", "开源项目", "索引与参考", "项目实战", "英语"].includes(subLabel)) {
      subLabel = domain === "exam" ? "公共课" : "工程实践";
    }
    if (domain === "exam" && subLabel === "线性代数") {
      subLabel = "考研线代";
    }

    const hubKey = `${domain}:${subLabel}`;
    const hubId = `hub:${hubKey}`;

    const existingHub = hubCounts.get(hubKey);
    if (existingHub) {
      existingHub.count += 1;
    } else {
      hubCounts.set(hubKey, { id: hubId, label: subLabel, domain, count: 1 });
    }

    const normalizedHref = entry.href.endsWith("/") ? entry.href : `${entry.href}/`;
    hrefToNodeId.set(normalizedHref, entry.slug);

    nodes.push({
      id: entry.slug,
      label: entry.title,
      href: entry.href,
      domain,
      topic: subLabel,
      kind: "note",
      weight: 1,
    });

    edges.push({ source: hubId, target: entry.slug, kind: "topic" });
  }

  for (const hub of hubCounts.values()) {
    nodes.unshift({
      id: hub.id,
      label: hub.label,
      domain: hub.domain,
      topic: hub.label,
      kind: "hub",
      weight: hub.count,
    });
  }

  const seenRefs = new Set<string>();
  const degreeBoost = new Map<string, number>();

  for (const page of blogPages) {
    const entry = page.data;
    if (!entry.content) continue;
    for (const match of entry.content.matchAll(/(?<!!)\[[^\]]*]\(((?:[^()\n]|\([^()\n]*\))+)\)/g)) {
      const resolved = resolveSingleVaultHref(match[1], entry.sourcePath);
      if (!resolved) continue;
      const baseHref = resolved.split("#")[0];
      const targetId = hrefToNodeId.get(baseHref);
      if (!targetId || targetId === entry.slug) continue;
      const edgeKey = [entry.slug, targetId].sort().join("::");
      if (seenRefs.has(edgeKey)) continue;
      seenRefs.add(edgeKey);
      edges.push({ source: entry.slug, target: targetId, kind: "ref" });
      degreeBoost.set(entry.slug, (degreeBoost.get(entry.slug) ?? 0) + 1);
      degreeBoost.set(targetId, (degreeBoost.get(targetId) ?? 0) + 1);
    }
  }

  for (const node of nodes) {
    if (node.kind === "note") {
      node.weight = 1 + (degreeBoost.get(node.id) ?? 0);
    }
  }

  return { nodes, edges };
};

export const blogGraphData = buildBlogGraph();
