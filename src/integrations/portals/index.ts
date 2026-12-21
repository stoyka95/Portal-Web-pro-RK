import "server-only";
import { mockPortal } from "./mock";
import type { PortalProvider } from "./types";

export type { DailyStat, ListingExport, PortalInquiry, PortalProvider } from "./types";
export { PortalError } from "./types";

/** Všechny portály jsou zatím mock (Sreality a další až s přístupy a souhlasem – docs/05-integrace.md). */
export function getPortalProvider(code: string): PortalProvider {
  return mockPortal(code);
}
