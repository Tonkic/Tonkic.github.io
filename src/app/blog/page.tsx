import Link from "next/link";
import { BlogKnowledgeGraph } from "@/components/BlogKnowledgeGraph";
import { LocalizedText } from "@/components/LocalizedText";
import { messages } from "@/i18n/messages";
import { blogListEntries, compactBlogGraphData, curatedBlogEntries } from "@/lib/blog-source";

export const metadata = {
  title: "Blog",
  description: "Tonkic 的人工智能、计算机与学习知识库。 AI, computing, and learning notes from Tonkic.",
  alternates: { canonical: "/blog/" },
};

export default function BlogPage() {
  return (
    <div className="blog-workspace-home">
      <header className="editorial-masthead blog-masthead">
        <div className="editorial-masthead-meta">
          <span className="eyebrow">01 — Knowledge Archive</span>
          <span className="editorial-masthead-sub">{blogListEntries.length} NOTES</span>
        </div>
        <div className="editorial-masthead-main">
          <h1 className="editorial-title">
            <span data-lang="zh">知识库</span>
            <span data-lang="en">Knowledge Base</span>
          </h1>
        </div>
      </header>

      <BlogKnowledgeGraph data={compactBlogGraphData} />

      {curatedBlogEntries.length > 0 ? (
        <section className="blog-index-section">
          <h2 className="blog-index-section-title">
            <LocalizedText text={{ zh: messages.zh.blog.featured, en: messages.en.blog.featured }} />
          </h2>
          <div className="blog-note-index">
            {curatedBlogEntries.map((entry, idx) => (
              <Link className="blog-note-row" href={entry.href} key={entry.slug} prefetch={false}>
                <span className="blog-note-num">{String(idx + 1).padStart(2, "0")}</span>
                <div className="blog-note-row-main">
                  <div className="blog-note-row-head">
                    <strong>{entry.title}</strong>
                    <span>{entry.tags?.slice(0, 3).join(" / ") || "Note"}</span>
                  </div>
                  {entry.summary ? <p>{entry.summary.slice(0, 76)}</p> : null}
                </div>
                <i aria-hidden="true">↗</i>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
