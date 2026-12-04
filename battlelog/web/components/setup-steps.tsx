import type { ReactNode } from 'react';

export type SetupStep = { image: string; title: string; description: ReactNode };

export function SetupSteps({ label, steps }: { label: string; steps: readonly SetupStep[] }) {
  return <ol className="mt-5 grid list-none gap-3 sm:grid-cols-3" role="list" aria-label={label}>
    {steps.map(({ image, title, description }, index) => (
      <li key={image} className="min-w-0 border border-line">
        <img src={image} width="720" height="400" alt="" loading="lazy" decoding="async" className="block h-auto w-full border-b border-line" />
        <div className="p-3">
          <h3 className="font-display text-base font-bold uppercase"><span className="text-accent">{index + 1}.</span> {title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-dim">{description}</p>
        </div>
      </li>
    ))}
  </ol>;
}
