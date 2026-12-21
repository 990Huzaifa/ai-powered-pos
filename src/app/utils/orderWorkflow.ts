export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PLACED",
  "ACCEPTED",
  "REJECTED",
  "PREPARING",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "DELIVERY_FAILED",
  "CANCELLED",
  "EXPIRED",
] as const;

export type OrderStatusCode = (typeof ORDER_STATUSES)[number];
export type FulfillmentType = "SERVING" | "PICKUP" | "DELIVERY";
export type OrderChannel = "POS" | "WHATSAPP";

const SHARED_CANCEL = ["CANCELLED", "REJECTED"] as const;

const COUNTER_FLOW: Partial<Record<OrderStatusCode, OrderStatusCode[]>> = {
  PENDING_PAYMENT: ["PLACED", "ACCEPTED", "EXPIRED", ...SHARED_CANCEL],
  PLACED: ["ACCEPTED", ...SHARED_CANCEL],
  ACCEPTED: ["PREPARING", ...SHARED_CANCEL],
  PREPARING: ["READY_FOR_DISPATCH", ...SHARED_CANCEL],
  READY_FOR_DISPATCH: ["DELIVERED", ...SHARED_CANCEL],
};

const DELIVERY_FLOW: Partial<Record<OrderStatusCode, OrderStatusCode[]>> = {
  PENDING_PAYMENT: ["PLACED", "ACCEPTED", "EXPIRED", ...SHARED_CANCEL],
  PLACED: ["ACCEPTED", ...SHARED_CANCEL],
  ACCEPTED: ["PREPARING", ...SHARED_CANCEL],
  PREPARING: ["READY_FOR_DISPATCH", ...SHARED_CANCEL],
  READY_FOR_DISPATCH: ["OUT_FOR_DELIVERY", ...SHARED_CANCEL],
  OUT_FOR_DELIVERY: ["DELIVERED", "DELIVERY_FAILED"],
  DELIVERY_FAILED: ["OUT_FOR_DELIVERY", "CANCELLED"],
};

export function nextStatuses(
  fulfillmentType: FulfillmentType | string | undefined,
  status: string,
): OrderStatusCode[] {
  const map = fulfillmentType === "DELIVERY" ? DELIVERY_FLOW : COUNTER_FLOW;
  return map[status as OrderStatusCode] ?? [];
}

export function displayStatus(
  status?: string | null,
  fulfillmentType?: FulfillmentType | string | null,
) {
  if (!status) return "-";
  if (status === "READY_FOR_DISPATCH") {
    if (fulfillmentType === "SERVING") return "Ready to serve";
    if (fulfillmentType === "PICKUP") return "Ready for pickup";
  }
  if (status === "DELIVERED") {
    if (fulfillmentType === "SERVING") return "Served";
    if (fulfillmentType === "PICKUP") return "Picked up";
  }
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function channelLabel(channel?: string | null) {
  if (channel === "POS") return "Offline / POS";
  if (channel === "WHATSAPP") return "Online / WhatsApp";
  return channel || "-";
}

export function fulfillmentLabel(type?: string | null) {
  if (type === "SERVING") return "Serving";
  if (type === "PICKUP") return "Pickup";
  if (type === "DELIVERY") return "Delivery";
  return type || "-";
}

export function paymentMethodLabel(method?: string | null) {
  if (method === "COD") return "Cash";
  if (method === "ONLINE") return "Online";
  return method || "-";
}

export function primaryActionLabel(
  status: string,
  fulfillmentType?: FulfillmentType | string | null,
) {
  const next = nextStatuses(fulfillmentType ?? undefined, status)[0];
  if (!next) return null;
  if (next === "READY_FOR_DISPATCH" && fulfillmentType === "SERVING") return "Mark ready to serve";
  if (next === "DELIVERED" && fulfillmentType === "SERVING") return "Mark served";
  if (next === "READY_FOR_DISPATCH" && fulfillmentType === "PICKUP") return "Mark ready for pickup";
  if (next === "DELIVERED" && fulfillmentType === "PICKUP") return "Mark picked up";
  if (next === "OUT_FOR_DELIVERY") return "Send out for delivery";
  if (next === "DELIVERED") return "Mark delivered";
  if (next === "PREPARING") return "Start preparing";
  if (next === "ACCEPTED") return "Accept order";
  return `Mark ${displayStatus(next, fulfillmentType)}`;
}
