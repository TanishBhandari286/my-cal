import { ImageResponse } from "next/og";
import { CalendarMark } from "../lib/logo";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<CalendarMark size={32} />, size);
}
