/** Small pieces both server pages and the two apps use. */
import type { ReactNode } from "react";

/** The coloured title pill at the head of a card. */
export function Chip({ icon, children, as: Tag = "h2" }: { icon: ReactNode; children: ReactNode; as?: "h1" | "h2" | "h3" | "p" }) {
  return (
    <Tag className="chip">
      <span className="ico" aria-hidden="true">
        {icon}
      </span>
      {children}
    </Tag>
  );
}

export function CardHead({ icon, title, note, as, children }: { icon: ReactNode; title: ReactNode; note?: ReactNode; as?: "h1" | "h2"; children?: ReactNode }) {
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2">
      <Chip icon={icon} as={as}>
        {title}
      </Chip>
      {note !== undefined && <span className="text-sm text-mute">{note}</span>}
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </div>
  );
}

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end gap-x-4 gap-y-3 px-1">
      <div className="min-w-0 flex-1 basis-60">
        <h1>{title}</h1>
        {note && <p className="mt-0.5 text-mute">{note}</p>}
      </div>
      {children}
    </header>
  );
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export const Avatar = ({ name, small }: { name: string; small?: boolean }) => (
  <span className={`avatar ${small ? "!h-7 !w-7 !text-[12px]" : ""}`} aria-hidden="true">
    {initials(name)}
  </span>
);

export const Alert = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-sm bg-bad-soft px-3.5 py-2.5 font-semibold text-bad">
    {children}
  </p>
);
