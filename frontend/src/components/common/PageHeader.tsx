interface PageHeaderProps {
  /** Page title set in the engraved display face */
  title: string;
  /** One plain sentence saying what the page is for */
  lede?: React.ReactNode;
  /** Page-level actions aligned right */
  actions?: React.ReactNode;
}

/** Title block at the top of every app page. */
export default function PageHeader({ title, lede, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-6">
      <div className="min-w-0 max-w-3xl">
        <h1 className="font-display text-[2rem] font-medium leading-[1.1] tracking-[-0.015em] text-ink sm:text-[2.25rem]">
          {title}
        </h1>
        {lede && <p className="mt-2 text-base text-ink-2">{lede}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
