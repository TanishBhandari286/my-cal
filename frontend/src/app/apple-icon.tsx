import { ImageResponse } from "next/og";
import { CalendarMark } from "../lib/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<CalendarMark size={180} />, size);
}
