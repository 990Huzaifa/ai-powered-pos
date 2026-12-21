import { cn } from "./ui/utils";
import { labelize } from "@/app/utils";

const tones = {
  solid: "bg-neutral-900 text-white border-neutral-900",
  dark: "bg-neutral-700 text-white border-neutral-700",
  mid: "bg-neutral-300 text-neutral-900 border-neutral-300",
  light: "bg-neutral-100 text-neutral-700 border-neutral-200",
  outline: "bg-transparent text-neutral-700 border-neutral-400",
  red: "bg-red-50 text-red-700 border-red-200",
} as const;

const map: Record<string, keyof typeof tones> = {
  // order
  PENDING_PAYMENT: "light",
  PLACED: "outline",
  ACCEPTED: "mid",
  PREPARING: "mid",
  READY_FOR_DISPATCH: "dark",
  OUT_FOR_DELIVERY: "dark",
  DELIVERED: "solid",
  REJECTED: "red",
  DELIVERY_FAILED: "red",
  CANCELLED: "red",
  EXPIRED: "light",
  // payment
  UNPAID: "light",
  PENDING: "light",
  PAID: "solid",
  FAILED: "red",
  PARTIALLY_REFUNDED: "mid",
  REFUNDED: "dark",
  // delivery / refund
  DISPATCHED: "dark",
  SUCCEEDED: "solid",
  // rider
  AVAILABLE: "solid",
  ON_ROUTE: "dark",
  OFFLINE: "light",
  // generic
  ACTIVE: "solid",
  SUSPENDED: "red",
  INACTIVE: "light",
  // conversation
  IDLE: "light",
  HUMAN_HANDOVER: "dark",
  ORDER_PLACED: "solid",
};

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const tone = tones[map[status ?? ""] ?? "light"];
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tone,
        className,
      )}
    >
      {labelize(status)}
    </span>
  );
}
