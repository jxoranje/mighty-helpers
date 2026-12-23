"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import logo from "@/app/components/images/logo.png";

const NAV_ITEMS = [
  {
    label: "Kids",
    icon: "🌟",
    href: "/kids",
    matches: ["/kids"],
  },
  {
    label: "Parent Dashboard",
    icon: "🏠",
    href: "/dashboard",
    matches: ["/dashboard", "/chores", "/rewards", "/settings"],
  },
];

export default function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createBrowserClient(), []);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Unable to sign out:", error);
      }

      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-soft)] bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/kids"
          className="flex shrink-0 items-center gap-2"
          aria-label="Go to Mighty Helpers home"
        >
          <Image
            src={logo}
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl object-cover shadow-sm"
            priority
          />

          <span className="hidden text-sm font-semibold text-[var(--foreground)] md:inline">
            Mighty Helpers
          </span>
        </Link>

        <nav
          className="flex items-center justify-end gap-2 sm:gap-3"
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = item.matches.some(
              (path) =>
                pathname === path || pathname?.startsWith(`${path}/`)
            );

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
                  isActive
                    ? "bg-[var(--accent)] text-white shadow-[0_10px_24px_rgba(15,118,110,0.25)]"
                    : "border border-[var(--border-strong)] bg-white text-[var(--foreground)] shadow-sm hover:bg-[var(--panel-soft)]"
                }`}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="inline-flex min-h-11 items-center rounded-full border border-[var(--danger-border)] bg-white px-4 py-2 text-sm font-medium text-[var(--danger-text)] transition-colors hover:bg-[var(--danger-soft)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? "Logging out…" : "Log out"}
          </button>
        </nav>
      </div>
    </header>
  );
}