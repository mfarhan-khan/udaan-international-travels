import { ImageResponse } from "next/og";
import { PLANE_PATH } from "@/components/logo";

/** The airplane app icon, drawn at any size (browser tab and phone home screen). */
export function appIcon(px: number, rounded = true) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1f4fa3",
          borderRadius: rounded ? px * 0.22 : 0,
        }}
      >
        <svg
          width={px * 0.6}
          height={px * 0.6}
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth={px <= 32 ? 2.4 : 1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transform: "rotate(-12deg)" }}
        >
          <path d={PLANE_PATH} />
        </svg>
      </div>
    ),
    { width: px, height: px },
  );
}
