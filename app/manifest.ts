import type { MetadataRoute } from "next";

// The web app manifest: what makes "Add to Home Screen" produce an app with
// its own icon, name and full-screen window instead of a browser bookmark.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VIVIT",
    short_name: "VIVIT",
    description: "A student life dashboard for Centennial Academy: school, homework, fitness and goals in one place.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // The launch screen and the window's own bar: the same black as the header and tab bar.
    background_color: "#0d0d0d",
    theme_color: "#0d0d0d",
    orientation: "any",
    lang: "en",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
