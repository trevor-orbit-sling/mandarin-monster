import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mandarin Monster",
    short_name: "Mandarin",
    description: "Daily Mandarin study with FSRS and guided conversation",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f0e8",
    theme_color: "#1f5134",
    icons: [
      {
        src: "/next.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
