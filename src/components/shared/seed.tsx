"use client";

import { useEffect, useRef } from "react";
import { db, DEFAULT_SETTINGS, CATEGORY_PRESETS } from "@/lib/db";
import { uid } from "@/lib/utils";

const SEED_FLAG = "ascend-seeded-v1";

/**
 * First-run bootstrap: creates the singleton settings row and a starter set of
 * categories so the UI is immediately usable. No demo statistics are generated —
 * every analytics value stays at zero until the user actually acts.
 */
export function AppBootstrap() {
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    void (async () => {
      const settings = await db.settings.get("app");
      if (!settings) await db.settings.put(DEFAULT_SETTINGS);

      const categoryCount = await db.categories.count();
      const seeded = typeof window !== "undefined" && localStorage.getItem(SEED_FLAG);
      if (categoryCount === 0 && !seeded) {
        await db.categories.bulkAdd(
          CATEGORY_PRESETS.map((preset) => ({
            id: uid("cat"),
            ...preset,
            createdAt: new Date().toISOString(),
          })),
        );
        localStorage.setItem(SEED_FLAG, "1");
      }
    })();
  }, []);

  return null;
}
