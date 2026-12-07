import { ImageResponse } from "next/og";

/** The "U" app icon, drawn at any size (used for the browser tab and the phone home screen). */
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
          color: "white",
          fontSize: px * 0.56,
          fontWeight: 700,
          fontFamily: "sans-serif",
          borderRadius: rounded ? px * 0.22 : 0,
        }}
      >
        U
      </div>
    ),
    { width: px, height: px },
  );
}
