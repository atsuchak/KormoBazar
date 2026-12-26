import Link from "next/link";
import type { ReactNode } from "react";
import { LINK, PANEL } from "@/components/admin/styles";
import type { AdminPerson } from "@/lib/api";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`overflow-hidden ${PANEL}`}>
      <h2 className="px-4 py-3 text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] leading-5 text-ink-soft">{label}</dt>
      <dd className="whitespace-pre-line leading-5 tabular-nums [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

export function PersonLink({ person }: { person: AdminPerson | null }) {
  if (!person) return "Nobody";
  return (
    <Link href={`/admin/users/${person.id}`} className={LINK}>
      {person.name}
    </Link>
  );
}

interface DetailsProps {
  back: { href: string; label: string };
  title: string;
  subtitle: string;
  /** Status and actions, on the right. */
  aside: ReactNode;
  children: ReactNode;
}

/** Page of one booking or payment: facts and history on the left, status on the right. */
export function Details({ back, title, subtitle, aside, children }: DetailsProps) {
  return (
    <>
      <Link href={back.href} className={`w-fit ${LINK}`}>
        {back.label}
      </Link>
      <div className="mb-4 mt-2">
        <h1 className="text-xl font-medium leading-7 [overflow-wrap:anywhere]">{title}</h1>
        <p className="text-ink-soft">{subtitle}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_336px] xl:gap-6">
        <div className="flex min-w-0 flex-col gap-4 xl:gap-6">{children}</div>
        <aside className="flex flex-col gap-4 xl:gap-6">{aside}</aside>
      </div>
    </>
  );
}
