import { forwardRef } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";

const baseClasses =
  "group relative flex min-h-[92px] items-center gap-4 rounded-xl border border-border bg-surface-alt/60 p-4 text-left transition-colors duration-200 hover:bg-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent sm:p-5";

const circleClasses =
  "flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand ring-1 ring-inset ring-border";

const QuickActionCard = forwardRef(
  (
    { icon: Icon, title, hint, to, onClick, className = "", "aria-label": ariaLabel, children, ...props },
    ref
  ) => {
    const Component = to ? Link : "button";

    return (
      <Component
        ref={ref}
        {...(to ? { to } : { type: 'button' })}
        onClick={onClick}
        aria-label={ariaLabel || title}
        className={clsx(baseClasses, className)}
        {...props}
      >
        {Icon && (
          <span className={circleClasses} aria-hidden="true">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-base font-medium text-text dark:text-slate-100">
            {title}
          </p>
          {hint && (
            <p className="mt-1 text-xs text-muted/80">{hint}</p>
          )}
          {children}
        </div>
        <span
          className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-inset ring-border/70 transition group-hover:ring-border"
          aria-hidden="true"
        />
      </Component>
    );
  }
);

QuickActionCard.displayName = "QuickActionCard";

export default QuickActionCard;
