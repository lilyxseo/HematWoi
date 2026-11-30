import Breadcrumbs from "./Breadcrumbs";

export default function PageHeader({ title, description, children }) {
  return (
    <header className="mb-[var(--section-y)] min-w-0">
      <Breadcrumbs />
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-bold tracking-tight text-text sm:text-2xl">
            {title}
          </h1>
          {description && (
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
              {description}
            </p>
          )}
        </div>
        {children && (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:shrink-0 sm:justify-end">
            {children}
          </div>
        )}
      </div>
    </header>
  );
}
