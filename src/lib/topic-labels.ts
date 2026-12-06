export const SEGMENT_DISPLAY_MAP: Record<string, string> = {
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

export const cleanBlogSummary = (summary: string) =>
  summary.replace(/^aliases:\s*/i, "").trim();

export const toVirtualBlogPath = (slug: string, sourcePath?: string) => {
  const raw = sourcePath?.replace(/\\/g, "/") ?? `${slug}.md`;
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
