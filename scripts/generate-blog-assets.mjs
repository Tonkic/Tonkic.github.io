import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loader } from "fumadocs-core/source";
import ts from "typescript";

const rootUrl = new URL("../", import.meta.url);
const obsidianPath = fileURLToPath(new URL("src/data/obsidian-blog.ts", rootUrl));
const topicLabelsPath = fileURLToPath(new URL("src/lib/topic-labels.ts", rootUrl));
const treeOutPath = fileURLToPath(new URL("src/data/blog-tree.generated.json", rootUrl));
const searchOutPath = fileURLToPath(new URL("public/blog-search.json", rootUrl));

const FALLBACK_ENTRIES = [
  {
    slug: "site-building-log",
    title: "个人网站重构记录",
    summary: "记录个人网站迁移到 Next.js 与 TypeScript 静态架构时的结构取舍。",
    href: "/blog/site-building-log",
    tags: ["Website", "Next.js"],
  },
];

async function loadTopicHelpers() {
  const source = await readFile(topicLabelsPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(transpiled).toString("base64")}`);
}

async function loadObsidianEntries() {
  const raw = await readFile(obsidianPath, "utf8");
  const marker = raw.indexOf("= [");
  if (marker >= 0) {
    const jsonSlice = raw.slice(marker + 2).trim().replace(/;\s*$/, "");
    try {
      const parsed = JSON.parse(jsonSlice);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Fall through to TypeScript transpiler
    }
  }

  const transpiled = ts.transpileModule(raw, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(transpiled).toString("base64")}`);
  return Array.isArray(mod.obsidianBlogEntries) ? mod.obsidianBlogEntries : [];
}

const stripTrailingUnderscore = (name) =>
  typeof name === "string" || typeof name === "number" ? String(name).replace(/_$/, "") : "";

const urlToSlug = (url) => String(url || "").replace(/^\/blog\//, "").replace(/\/+$/, "");

function compactTreeNodes(nodes) {
  const result = [];
  for (const node of nodes) {
    if (node.type === "page") {
      result.push([stripTrailingUnderscore(node.name), urlToSlug(node.url)]);
    } else if (node.type === "folder") {
      const children = compactTreeNodes(node.children || []);
      const folderName = stripTrailingUnderscore(node.name);
      if (node.index && typeof node.index === "object" && node.index.url) {
        result.push([folderName, children, urlToSlug(node.index.url), stripTrailingUnderscore(node.index.name)]);
      } else {
        result.push([folderName, children]);
      }
    }
  }
  return result;
}

async function writeIfChanged(filePath, content) {
  await mkdir(dirname(filePath), { recursive: true });
  try {
    const prev = await readFile(filePath, "utf8");
    if (prev === content) return false;
  } catch {
    // File does not exist yet
  }
  await writeFile(filePath, content, "utf8");
  return true;
}

async function run() {
  const [{ formatTopicLabel, cleanBlogSummary, toVirtualBlogPath }, rawEntries] = await Promise.all([
    loadTopicHelpers(),
    loadObsidianEntries(),
  ]);

  const entries = rawEntries.length ? rawEntries : FALLBACK_ENTRIES;

  const files = entries.map((entry) => {
    const virtualPath = toVirtualBlogPath(entry.slug, entry.sourcePath);
    return {
      type: "page",
      path: virtualPath,
      absolutePath: virtualPath,
      slugs: [entry.slug],
      data: {
        title: entry.title,
      },
    };
  });

  const source = loader({
    baseUrl: "/blog",
    source: { files },
  });

  const compactTree = compactTreeNodes(source.getPageTree().children);

  const searchTuples = entries.map((entry) => {
    const summary = cleanBlogSummary(entry.summary || "").slice(0, 72);
    const tags = Array.isArray(entry.tags) ? entry.tags.map(formatTopicLabel).join(" / ") : "";
    const rawFile = entry.sourcePath ? entry.sourcePath.replace(/\\/g, "/").split("/").pop()?.replace(/\.md$/i, "") ?? "" : "";
    const fileStem = rawFile && rawFile.toLocaleLowerCase() !== String(entry.title || "").toLocaleLowerCase() ? rawFile : "";
    return fileStem ? [entry.slug, entry.title, summary, tags, fileStem] : [entry.slug, entry.title, summary, tags];
  });

  const treeJson = JSON.stringify(compactTree);
  const searchJson = JSON.stringify(searchTuples);

  await Promise.all([
    writeIfChanged(treeOutPath, treeJson),
    writeIfChanged(searchOutPath, searchJson),
  ]);

  console.log(
    `Generated blog assets: tree=${(Buffer.byteLength(treeJson) / 1024).toFixed(1)}KB, search=${(Buffer.byteLength(searchJson) / 1024).toFixed(1)}KB (${entries.length} entries)`,
  );
}

await run();
