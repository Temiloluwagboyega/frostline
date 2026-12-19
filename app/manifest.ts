import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Frostline: winter emergency help",
    short_name: "Frostline",
    description: "Get help in a winter emergency, find a warm place and see dangerous roads.",
    start_url: "/",
    display: "standalone",
    background_color: "#f3f7fa",
    theme_color: "#0c1f31",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
