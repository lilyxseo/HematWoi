import { useId } from 'react';

interface Option {
  value: string;
  label: string;
}

interface Props {
  label: string;
  value: string;
  options: Option[];
  onChange: (val: string) => void;
  tooltip?: string;
}

export default function Select({ label, value, options, onChange, tooltip }: Props) {
  const id = useId();
  return (
    <div className="block text-sm" title={tooltip}>
      <label htmlFor={id} className="mb-1 block">{label}</label>
      <select
        id={id}
        className="input w-full min-w-0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
