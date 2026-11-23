import type { MetadataRoute } from "next";

const ROUTES = [
  "",
  "/goals",
  "/yearly-plan",
  "/monthly-plan",
  "/weekly-plan",
  "/daily-tasks",
  "/calendar",
  "/achievements",
  "/focus",
  "/reading",
  "/learning",
  "/analytics",
  "/journal",
  "/settings",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ascend.app";
  return ROUTES.map((route) => ({
    url: `${base}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1 : 0.7,
  }));
}
