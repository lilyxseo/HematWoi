import { useId } from "react";

export default function Input({
  label,
  type = "text",
  value,
  onChange,
  name,
  required,
  helper,
  error,
  ...props
}) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const describedBy = [props["aria-describedby"], helper ? id + "-helper" : null, error ? id + "-error" : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1.5">
      <div className="relative">
        <input
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder=" "
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...props}
          className="peer min-h-[44px] w-full rounded-2xl border border-border-subtle bg-surface-alt px-3 pb-1 pt-4 text-sm text-text transition-colors placeholder:text-transparent focus-visible:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 disabled:cursor-not-allowed disabled:opacity-60 read-only:bg-surface"
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-3 top-2 text-xs font-medium text-muted transition-all peer-placeholder-shown:top-3 peer-placeholder-shown:text-sm peer-placeholder-shown:text-muted peer-focus:top-1.5 peer-focus:text-xs peer-focus:text-primary"
        >
          {label}
        </label>
      </div>
      {helper ? <p id={id + "-helper"} className="form-helper">{helper}</p> : null}
      {error ? <p id={id + "-error"} role="alert" className="form-error flex items-center gap-1">{error}</p> : null}
    </div>
  );
}
