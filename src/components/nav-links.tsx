'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Orçamento' },
  { href: '/requests', label: 'Solicitações' },
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className='flex gap-1 text-sm'>
      {LINKS.map(({ href, label }) => {
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-md px-3 py-2 font-medium transition-colors ${
              active ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-background hover:text-foreground'
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
