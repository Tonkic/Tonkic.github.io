export type CompactPageTuple = [name: string, slug: string];

export type CompactFolderTuple =
  | [name: string, children: CompactTreeNode[]]
  | [name: string, children: CompactTreeNode[], indexSlug: string, indexName: string];

export type CompactTreeNode = CompactPageTuple | CompactFolderTuple;

export type CompactSearchTuple =
  | [slug: string, title: string, summary: string, tags: string]
  | [slug: string, title: string, summary: string, tags: string, fileStem: string];

export type GraphDomain = "ai" | "exam" | "math";

/**
 * Compact tuple encoding for /blog knowledge graph to minimize RSC/HTML payload size.
 * - domainIndex: 0 = "ai", 1 = "exam", 2 = "math"
 * - hubs: [label, domainIndex, weight]
 * - notes: [slug, label, hubIndex, weight]
 * - refs: [sourceNoteIndex, targetNoteIndex]
 */
export type CompactBlogGraphData = {
  hubs: Array<[label: string, domainIndex: 0 | 1 | 2, weight: number]>;
  notes: Array<[slug: string, label: string, hubIndex: number, weight: number]>;
  refs: Array<[sourceIdx: number, targetIdx: number]>;
};
