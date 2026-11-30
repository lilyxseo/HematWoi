import { useEffect } from "react";
import clsx from "clsx";

export default function MainLayout({
  sidebar = null,
  children,
  hideSidebar = false,
  topbar = null,
  className = "",
}) {
  useEffect(() => {
    const { style } = document.body;
    const prevOverflowX = style.overflowX;
    style.overflowX = "hidden";
    return () => {
      style.overflowX = prevOverflowX;
    };
  }, []);

  return (
    <div className={clsx("relative flex h-[100dvh] min-w-0 bg-bg text-text", className)}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-[100] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-text focus:shadow-lg">Lewati navigasi, ke konten utama</a>
      {!hideSidebar && sidebar}
      <div
        className={clsx(
          "flex h-[100dvh] w-full min-w-0 flex-col overflow-hidden transition-[padding-left] duration-300 ease-out",
          hideSidebar ? "pl-0" : "pl-0 lg:pl-[var(--sidebar-width)]"
        )}
      >
        {topbar}
        <main
          id="main"
          tabIndex={-1}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
