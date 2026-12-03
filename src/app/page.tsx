import type { Metadata } from "next";
import { HomeHero } from "@/components/HomeHero";
import { blogGraphData, blogListEntries, curatedBlogEntries } from "@/lib/blog-source";
import { githubRepoSnapshot } from "@/data/site";
import relaySnapshotData from "@/data/relay-snapshot.json";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const originalRepos = githubRepoSnapshot.projects.filter((repo) => !repo.isFork);
  const totalStars = githubRepoSnapshot.projects.reduce((sum, repo) => sum + repo.stars, 0);
  const topRepos = originalRepos.slice(0, 4).map((repo) => ({
    name: repo.name,
    stars: repo.stars,
    language: repo.language || "Markdown",
  }));

  let ai = 0;
  let exam = 0;
  let math = 0;
  for (const node of blogGraphData.nodes) {
    if (node.kind !== "note") continue;
    if (node.domain === "ai") ai += 1;
    else if (node.domain === "exam") exam += 1;
    else math += 1;
  }

  const featuredNotes = curatedBlogEntries.slice(0, 4).map((entry) => ({
    title: entry.title,
    href: entry.href,
    topic: entry.tags?.slice(1, 3).join(" / ") || entry.tags?.[0] || "Note",
  }));

  return (
    <HomeHero
      domainCounts={{ ai, exam, math }}
      featuredNotes={featuredNotes}
      noteCount={blogListEntries.length}
      relayReachable={Boolean(relaySnapshotData.health?.reachable)}
      repoCount={originalRepos.length}
      topRepos={topRepos}
      totalStars={totalStars}
    />
  );
}
