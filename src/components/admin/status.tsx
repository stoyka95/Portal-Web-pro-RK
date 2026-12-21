import { Pill, type Tone } from "./ui";
import { statusLabel, type PropertyStatus } from "@/server/admin/properties";
import { inquiryStatusLabel, type InquiryStatus } from "@/server/admin/inquiries";

const propertyTone: Record<PropertyStatus, Tone> = {
  draft: "neutral", preparing: "amber", published: "green", reserved: "blue", sold: "dark", rented: "dark", archived: "neutral",
};
export function PropertyStatusPill({ status }: { status: string }) {
  const s = status as PropertyStatus;
  return <Pill tone={propertyTone[s] ?? "neutral"}>{statusLabel[s] ?? status}</Pill>;
}

const inquiryTone: Record<InquiryStatus, Tone> = {
  new: "red", contacted: "amber", viewing: "blue", negotiating: "blue", won: "green", lost: "neutral",
};
export function InquiryStatusPill({ status }: { status: string }) {
  const s = status as InquiryStatus;
  return <Pill tone={inquiryTone[s] ?? "neutral"}>{inquiryStatusLabel[s] ?? status}</Pill>;
}

/** „před 3 h“ – jak dlouho poptávka čeká. */
export function waitingFor(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} dní`;
}
