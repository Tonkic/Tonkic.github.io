import type { Metadata } from "next";
import { HomeHero } from "@/components/HomeHero";
import { githubRepoSnapshot } from "@/data/site";
import relaySnapshotData from "@/data/relay-snapshot.json";
import { blogListEntries } from "@/lib/blog-source";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const totalStars = githubRepoSnapshot.projects.reduce((sum, repo) => sum + repo.stars, 0);

  return (
    <HomeHero
      noteCount={blogListEntries.length}
      relayReachable={Boolean(relaySnapshotData.health?.reachable)}
      totalStars={totalStars}
    />
  );
}
