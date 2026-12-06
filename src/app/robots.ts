import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register"],
        disallow: ["/app/", "/portal/", "/api/", "/invite/"],
      },
    ],
    sitemap: "https://cenvora.co.in/sitemap.xml",
    host: "https://cenvora.co.in",
  };
}
