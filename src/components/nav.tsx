"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const links = [
  { href: "/", label: "Home" },
  { href: "/auth", label: "Auth" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/study", label: "Study" },
  { href: "/intake", label: "Intake" },
  { href: "/conversation", label: "Conversation" },
  { href: "/import", label: "Import" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <nav className="mm-nav">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={clsx("mm-nav-link", pathname === link.href && "is-active")}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
