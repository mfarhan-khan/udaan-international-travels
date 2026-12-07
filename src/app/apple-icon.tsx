import { appIcon } from "@/lib/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iPhone rounds the corners itself, so draw a full square.
export default function AppleIcon() {
  return appIcon(180, false);
}
