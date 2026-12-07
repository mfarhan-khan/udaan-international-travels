import type { MetadataRoute } from "next";

/** Lets the owner "Add to Home Screen" so the app opens full-screen like a phone app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Udaan International Travels",
    short_name: "Udaan",
    description: "Bookings, payments and ledgers",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1f4fa3",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
