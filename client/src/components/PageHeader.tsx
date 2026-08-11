import { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <p className="mb-2 text-xs font-bold tracking-[0.18em] text-teal-700 uppercase">{eyebrow}</p>
        <h1 className="text-3xl font-black tracking-tight text-slate-950 md:text-4xl">{title}</h1>
        <p className="mt-3 text-sm leading-7 text-slate-500 md:text-base">{description}</p>
      </div>
      {action}
    </header>
  );
}
