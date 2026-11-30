import { ReactNode } from 'react';

interface Props {
  title: string;
  children: ReactNode;
}

export default function SettingsGroup({ title, children }: Props) {
  return (
    <section className="card min-w-0 space-y-4">
      <h2 className="font-semibold text-base text-text" id={title.replace(/\s+/g, '-')}>{title}</h2>
      <div className="space-y-2" aria-labelledby={title.replace(/\s+/g, '-')}>{children}</div>
    </section>
  );
}
