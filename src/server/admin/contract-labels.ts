export const CONTRACT_STATUSES = ["draft", "in_review", "ready", "sent", "partially_signed", "signed", "declined", "expired", "cancelled"] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];
export const contractStatusLabel: Record<string, string> = {
  draft: "Koncept",
  in_review: "Ke kontrole",
  ready: "Připraveno",
  sent: "Odesláno k podpisu",
  partially_signed: "Částečně podepsáno",
  signed: "Podepsáno",
  declined: "Odmítnuto",
  expired: "Vypršelo",
  cancelled: "Zrušeno",
};
