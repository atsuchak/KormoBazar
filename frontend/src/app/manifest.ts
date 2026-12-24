import type { MetadataRoute } from "next";

/** Lets people add the app to the home screen. An iPhone allows web push only from there. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KormoBazar",
    short_name: "KormoBazar",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#006045",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
