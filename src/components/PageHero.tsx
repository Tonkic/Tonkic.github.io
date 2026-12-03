export function PageHero({
  eyebrow,
  title,
  outline,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  outline: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="editorial-masthead">
      <div className="editorial-masthead-meta">
        <span className="eyebrow">{eyebrow}</span>
        <span className="editorial-masthead-sub">{outline}</span>
      </div>
      <div className="editorial-masthead-main">
        <h1 className="editorial-title">{title}</h1>
        {children ? <p className="editorial-copy">{children}</p> : null}
      </div>
    </header>
  );
}
