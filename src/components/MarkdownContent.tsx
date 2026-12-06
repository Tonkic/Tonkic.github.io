import Link from "next/link";
import type { ReactNode } from "react";
import katex from "katex";
import { CopyButton } from "@/components/CopyButton";
import { createHeadingId, stripMarkdownFrontmatter } from "@/lib/markdown";

const inlinePattern =
  /(`[^`]+`|\\\[[\s\S]*?\\\]|(?<!\\)\$\$[\s\S]*?(?<!\\)\$\$|\\\([^\\\n]*?\\\)|(?<![\\$\\])\$(?!\$)(?:\\.|[^$\\\n])*?(?<!\\)\$(?!\$)|!?\[[^\]]*]\((?:[^()\n]|\([^()\n]*\))+\)|\*\*[^*]+\*\*|~~[^~\n]+~~|(?<!\*)\*(?!\s)[^*\n]+(?<!\s)\*(?!\*))/g;

type Block =
  | { type: "code"; content: string; language: string }
  | { type: "heading"; depth: 1 | 2 | 3 | 4 | 5 | 6; content: string }
  | { type: "image"; alt: string; src: string }
  | { type: "math"; content: string }
  | { type: "table"; rows: string[][] }
  | { type: "list"; items: string[]; ordered: boolean }
  | { type: "blockquote"; content: string }
  | { type: "hr" }
  | { type: "paragraph"; content: string };

const splitTableRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

const isTableDivider = (line: string) =>
  /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);

const isHorizontalRule = (line: string) =>
  /^(?:-\s*){3,}$|^(?:\*\s*){3,}$|^(?:_\s*){3,}$/.test(line.trim());

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);

const latexCache = new Map<string, string>();

const renderLatex = (value: string, displayMode = false) => {
  const source = value.replace(/\u00a0/g, " ").replace(/%5C/gi, "\\").replace(/%20/g, " ").trim();
  if (!source) return "";

  const cacheKey = `${displayMode ? "D" : "I"}:${source}`;
  const cached = latexCache.get(cacheKey);
  if (cached !== undefined) return cached;

  let output: string;
  try {
    const rendered = katex.renderToString(source, {
      displayMode,
      errorColor: "inherit",
      output: "htmlAndMathml",
      strict: "ignore",
      throwOnError: false,
      trust: false,
    });
    output = rendered.includes("katex-error")
      ? `<span class="math-fallback">${escapeHtml(source)}</span>`
      : rendered;
  } catch {
    output = `<span class="math-fallback">${escapeHtml(source)}</span>`;
  }

  if (latexCache.size < 4000) latexCache.set(cacheKey, output);
  return output;
};

const sanitizeBrokenMathSvg = (input: string) =>
  input
    .replace(/!\[{1,2}[^\]]*?data:image\/svg\+xml[^\n]*?<title[^>]*>([^<]+)<(?:%2F|\/)title>[^\n]*/gi, (_match, rawLatex: string) => {
      try {
        const decoded = decodeURIComponent(rawLatex).split("||").pop()?.replace(/\]+$/, "").trim() ?? "";
        return decoded ? `\n$$\n${decoded}\n$$\n` : "";
      } catch {
        return "";
      }
    })
    .replace(/\[图片：data:image\/svg\+xml[^\n]*?<title[^>]*>([^<]+)<(?:%2F|\/)title>[^\n]*?\)/gi, (_match, rawLatex: string) => {
      try {
        const decoded = decodeURIComponent(rawLatex).split("|")[0]?.trim() ?? "";
        return decoded ? `$${decoded}$` : "";
      } catch {
        return "";
      }
    });

const resolveImageSource = (src: string, sourcePath?: string) => {
  if (/^(https?:|data:|\/)/.test(src)) return src;
  if (!sourcePath) return src;

  const segments = sourcePath.split("/").slice(0, -1);
  for (const part of decodeURI(src).split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") segments.pop();
    else segments.push(part);
  }

  return `https://raw.githubusercontent.com/Tonkic/tonkic-obsidian-vault/main/${segments
    .map(encodeURIComponent)
    .join("/")}`;
};

const parseVaultLabel = (href: string) => {
  const [pathPart, rawHash = ""] = href.split("#");
  let decodedPath = pathPart;
  let decodedHash = rawHash;
  try {
    decodedPath = decodeURI(pathPart);
    decodedHash = decodeURIComponent(rawHash);
  } catch {
    // Keep raw strings if malformed URI
  }
  const base = decodedPath
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.replace(/(?:\.md)+$/i, "");
  return [base, decodedHash].filter(Boolean).join(" § ") || href;
};

const resolveInternalLink = (href: string, linkMap?: Record<string, string>) => {
  if (/^(https?:|mailto:|tel:|#)/.test(href)) {
    return { href, external: /^https?:/.test(href), isRoute: false, resolved: true, fallbackLabel: href };
  }
  const target = linkMap?.[href];
  const fallbackLabel = parseVaultLabel(href);
  if (!target) {
    return { href, external: false, isRoute: false, resolved: false, fallbackLabel };
  }
  return { href: target, external: false, isRoute: target.startsWith("/"), resolved: true, fallbackLabel };
};

const readDisplayMathBlock = (lines: string[], start: number, delimiter: "$$" | "\\[", firstContent: string) => {
  const math: string[] = [];
  const closingDelimiter = delimiter === "$$" ? "$$" : "\\]";
  const firstClose = firstContent.indexOf(closingDelimiter);
  if (firstClose >= 0) {
    return { content: firstContent.slice(0, firstClose).trim(), end: start + 1 };
  }

  if (firstContent.trim()) math.push(firstContent);
  let index = start + 1;
  while (index < lines.length) {
    const close = lines[index].indexOf(closingDelimiter);
    if (close >= 0) {
      math.push(lines[index].slice(0, close));
      return { content: math.join("\n").trim(), end: index + 1 };
    }
    math.push(lines[index]);
    index += 1;
  }

  return { content: math.join("\n").trim(), end: index };
};

const parseBlocks = (content: string, skipLeadingTitle?: string): Block[] => {
  const cleaned = sanitizeBrokenMathSvg(stripMarkdownFrontmatter(content));
  const lines = cleaned
    .replace(/^w#\s+/gm, "# ")
    .replace(/\$\$\$\$/g, "$$\n$$")
    .replace(/\r\n/g, "\n")
    .split("\n");
  const blocks: Block[] = [];
  const normalizedTitle = skipLeadingTitle?.trim().toLocaleLowerCase() ?? "";
  let index = 0;

  while (index < lines.length) {
    const trimmed = lines[index].trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        code.push(lines[index]);
        index += 1;
      }
      blocks.push({ type: "code", content: code.join("\n"), language });
      index += 1;
      continue;
    }

    if (isHorizontalRule(trimmed)) {
      blocks.push({ type: "hr" });
      index += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, "").replace(/^\[![A-Z]+\]\s*/i, ""));
        index += 1;
      }
      const quoteText = quoteLines.filter(Boolean).join(" ");
      if (quoteText) blocks.push({ type: "blockquote", content: quoteText });
      continue;
    }

    const listMath = trimmed.match(/^(?:[-*]|\d+[.)])\s+(\$\$|\\\[)(.*)$/);
    if (listMath) {
      const delimiter = listMath[1] as "$$" | "\\[";
      const math = readDisplayMathBlock(lines, index, delimiter, listMath[2]);
      if (math.content) blocks.push({ type: "math", content: math.content });
      index = math.end;
      continue;
    }

    const displayDelimiter = trimmed.startsWith("$$") ? "$$" : trimmed.startsWith("\\[") ? "\\[" : null;
    if (displayDelimiter) {
      const math = readDisplayMathBlock(lines, index, displayDelimiter, trimmed.slice(displayDelimiter.length));
      if (math.content) blocks.push({ type: "math", content: math.content });
      index = math.end;
      continue;
    }

    const image = trimmed.match(/^!\[([^\]]*)]\(([^)]+)\)$/);
    if (image) {
      blocks.push({ type: "image", alt: image[1], src: image[2] });
      index += 1;
      continue;
    }

    if (trimmed.includes("|") && index + 1 < lines.length && isTableDivider(lines[index + 1])) {
      const rows = [splitTableRow(trimmed)];
      index += 2;
      while (index < lines.length && lines[index].trim().includes("|")) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      blocks.push({ type: "table", rows });
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (heading) {
      const depth = Math.min(heading[1].length, 6) as 1 | 2 | 3 | 4 | 5 | 6;
      const headingContent = heading[2].trim();
      if (blocks.length === 0 && depth === 1 && normalizedTitle && headingContent.toLocaleLowerCase() === normalizedTitle) {
        index += 1;
        continue;
      }
      blocks.push({
        type: "heading",
        depth,
        content: headingContent,
      });
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (
        index < lines.length &&
        /^[-*]\s+/.test(lines[index].trim()) &&
        !/^[-*]\s+(?:\$\$|\\\[)/.test(lines[index].trim())
      ) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ""));
        index += 1;
      }
      blocks.push({ type: "list", items, ordered: false });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (
        index < lines.length &&
        /^\d+[.)]\s+/.test(lines[index].trim()) &&
        !/^\d+[.)]\s+(?:\$\$|\\\[)/.test(lines[index].trim())
      ) {
        items.push(lines[index].trim().replace(/^\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push({ type: "list", items, ordered: true });
      continue;
    }

    const paragraph: string[] = [trimmed];
    index += 1;
    while (index < lines.length && lines[index].trim() && !/^(#{1,6})\s+/.test(lines[index].trim())) {
      const next = lines[index].trim();
      if (
        next.startsWith("```") ||
        isHorizontalRule(next) ||
        next.startsWith(">") ||
        next.startsWith("$$") ||
        next.startsWith("\\[") ||
        /^(?:[-*]|\d+[.)])\s+(?:\$\$|\\\[)/.test(next) ||
        /^[-*]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(next)
      ) break;
      if (next.includes("|") && index + 1 < lines.length && isTableDivider(lines[index + 1])) break;
      paragraph.push(next);
      index += 1;
    }
    blocks.push({ type: "paragraph", content: paragraph.join(" ") });
  }

  return blocks;
};

const renderInline = (text: string, sourcePath?: string, linkMap?: Record<string, string>): ReactNode => {
  const nodes: ReactNode[] = [];
  let cursor = 0;

  for (const match of text.matchAll(inlinePattern)) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));

    const token = match[0];
    const link = token.match(/^(!?)\[([^\]]*)]\(((?:[^()\n]|\([^()\n]*\))+)\)$/);
    if (link) {
      if (link[1]) {
        nodes.push(
          <img
            alt={link[2]}
            className="markdown-inline-image"
            decoding="async"
            key={match.index}
            loading="lazy"
            src={resolveImageSource(link[3], sourcePath)}
          />,
        );
      } else {
        const target = resolveInternalLink(link[3], linkMap);
        const label = link[2].trim() || target.fallbackLabel;

        if (!target.resolved) {
          const looksLikeVaultLink = link[3].includes("/") || /\.md(?:$|#|\?)/i.test(link[3]);
          nodes.push(
            looksLikeVaultLink ? (
              <span className="markdown-unresolved-link" key={match.index}>
                {label}
              </span>
            ) : (
              token
            ),
          );
        } else if (target.isRoute) {
          nodes.push(
            <Link href={target.href} key={match.index} prefetch={false}>
              {label}
            </Link>,
          );
        } else {
          nodes.push(
            <a
              href={target.href}
              key={match.index}
              rel={target.external ? "noreferrer" : undefined}
              target={target.external ? "_blank" : undefined}
            >
              {label}
            </a>,
          );
        }
      }
    } else if (token.startsWith("`")) {
      nodes.push(<code key={match.index}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith("**")) {
      nodes.push(<strong key={match.index}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("~~")) {
      nodes.push(<del key={match.index}>{token.slice(2, -2)}</del>);
    } else if (token.startsWith("*")) {
      nodes.push(<em key={match.index}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("$") || token.startsWith("\\(") || token.startsWith("\\[")) {
      const display = token.startsWith("$$") || token.startsWith("\\[");
      const delimiterLength = token.startsWith("$") ? (display ? 2 : 1) : 2;
      nodes.push(
        <span className={display ? "math-inline math-inline-display" : "math-inline"} key={match.index}>
          <span dangerouslySetInnerHTML={{ __html: renderLatex(token.slice(delimiterLength, -delimiterLength), display) }} />
        </span>,
      );
    }

    cursor = match.index + token.length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes.length ? nodes : text;
};

function renderBlocks(content: string, sourcePath?: string, linkMap?: Record<string, string>, title?: string) {
  const blocks = parseBlocks(content, title);
  const headingIds = new Map<string, number>();

  return blocks.map((block, index) => {
    if (block.type === "code") {
      return (
        <div className="code-block" key={index}>
          <div className="code-block-bar">
            <span className="code-lang">{block.language || "code"}</span>
            <CopyButton labelKey="blog.copy" value={block.content} />
          </div>
          <pre>
            <code>{block.content}</code>
          </pre>
        </div>
      );
    }

    if (block.type === "math") {
      return (
        <figure className="math-block" key={index}>
          <CopyButton labelKey="blog.copyFormula" value={`$$\n${block.content}\n$$`} />
          <div aria-label="Formula" className="math-block-content" role="math">
            <span dangerouslySetInnerHTML={{ __html: renderLatex(block.content, true) }} />
          </div>
        </figure>
      );
    }

    if (block.type === "hr") {
      return <hr className="markdown-hr" key={index} />;
    }

    if (block.type === "blockquote") {
      return (
        <blockquote className="markdown-quote" key={index}>
          <p>{renderInline(block.content, sourcePath, linkMap)}</p>
        </blockquote>
      );
    }

    if (block.type === "image") {
      const caption = block.alt && !/^pasted image\b/i.test(block.alt.trim()) ? block.alt : "";
      return (
        <figure className="markdown-image" key={index}>
          <img
            alt={caption || ""}
            decoding="async"
            loading="lazy"
            src={resolveImageSource(block.src, sourcePath)}
          />
          {caption ? <figcaption>{caption}</figcaption> : null}
        </figure>
      );
    }

    if (block.type === "table") {
      const [head, ...body] = block.rows;
      return (
        <div className="markdown-table-wrap" key={index}>
          <table>
            <thead>
              <tr>
                {head.map((cell, cellIndex) => (
                  <th key={cellIndex} scope="col">{renderInline(cell, sourcePath, linkMap)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{renderInline(cell, sourcePath, linkMap)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (block.type === "list") {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List key={index}>
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, sourcePath, linkMap)}</li>
          ))}
        </List>
      );
    }

    if (block.type === "heading") {
      const Heading = `h${Math.min(block.depth + 1, 6)}` as "h2" | "h3" | "h4" | "h5" | "h6";
      return <Heading id={createHeadingId(block.content, headingIds)} key={index}>{renderInline(block.content, sourcePath, linkMap)}</Heading>;
    }

    return <p key={index}>{renderInline(block.content, sourcePath, linkMap)}</p>;
  });
}

export function MarkdownContent({
  content,
  contentEn,
  linkMap,
  sourcePath,
  title,
}: {
  content: string;
  contentEn?: string;
  linkMap?: Record<string, string>;
  sourcePath?: string;
  title?: string;
}) {
  if (contentEn && contentEn !== content) {
    return (
      <>
        <div className="markdown-content" data-lang="zh">
          {renderBlocks(content, sourcePath, linkMap, title)}
        </div>
        <div className="markdown-content" data-lang="en">
          {renderBlocks(contentEn, sourcePath, linkMap, title)}
        </div>
      </>
    );
  }

  return (
    <div className="markdown-content">
      {renderBlocks(content, sourcePath, linkMap, title)}
    </div>
  );
}
