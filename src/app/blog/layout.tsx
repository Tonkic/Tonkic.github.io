import "katex/dist/katex.min.css";
import { BlogSidebar } from "@/components/BlogSidebar";

export default function BlogLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="blog-layout">
      <BlogSidebar />
      <div className="blog-layout-content">{children}</div>
    </div>
  );
}
