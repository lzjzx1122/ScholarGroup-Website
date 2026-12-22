"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export function OnboardingGuard({ active }: { active: boolean }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (active && pathname !== "/admin/profile") {
      router.replace("/admin/profile");
    }
  }, [active, pathname, router]);

  return null;
}
