import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Same Page",
    short_name: "Same Page",
    description: "Seven minutes. Two strangers. One mutual decision.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#120e2b",
    theme_color: "#120e2b",
    icons: [
      { src: "/brand/same-page-icon-maskable.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
