import { formatMoney } from "./money";
import type { Order } from "./types";

function esc(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function itemName(item: NonNullable<Order["items"]>[number]) {
  return item.nameSnapshot || item.name || item.itemName || "Item";
}

function itemDetail(item: NonNullable<Order["items"]>[number]) {
  const parts = [item.variantSnapshot, item.detailSnapshot, item.instructions].filter(Boolean);
  return parts.join(" · ");
}

function money(value: string | number | null | undefined, currency?: string) {
  return formatMoney(value, currency);
}

function row(left: string, right: string) {
  return `<div class="row"><span>${esc(left)}</span><span>${esc(right)}</span></div>`;
}

export function buildReceiptHtml(order: Order) {
  const restaurant = order.restaurant?.name || "AI Powered POS";
  const customer = order.customer?.displayName || "Walk-in";
  const phone = order.customer?.phone || "";
  const note =
    order.addressSnapshot && typeof order.addressSnapshot.note === "string"
      ? order.addressSnapshot.note
      : "";
  const items = order.items ?? [];
  const when = order.createdAt ? new Date(order.createdAt).toLocaleString() : "";

  const lines = items
    .map((item) => {
      const qty = item.quantity ?? item.qty ?? 1;
      const detail = itemDetail(item);
      return `
        <div class="item">
          <div class="row">
            <span>${esc(`${qty} x ${itemName(item)}`)}</span>
            <span>${esc(money(item.lineTotal ?? item.total ?? item.unitPrice, order.currency))}</span>
          </div>
          ${detail ? `<div class="muted">${esc(detail)}</div>` : ""}
        </div>`;
    })
    .join("");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Slip #${esc(order.orderNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #000;
      font-family: "Courier New", Courier, ui-monospace, monospace;
    }
    body {
      width: 80mm;
      padding: 3mm 3mm 8mm;
      font-size: 12px;
      line-height: 1.35;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .muted { color: #222; font-size: 11px; }
    .rule {
      border: none;
      border-top: 1px dashed #000;
      margin: 8px 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .item { margin: 6px 0; }
    .title {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }
    .total {
      font-size: 15px;
      font-weight: 700;
    }
    @media print {
      html, body { width: 80mm; }
    }
  </style>
</head>
<body>
  <div class="center title">${esc(restaurant)}</div>
  <div class="center muted">Order Slip</div>
  <hr class="rule" />
  ${row("Order", `#${order.orderNumber}`)}
  ${row("Date", when)}
  ${row("Customer", customer)}
  ${phone ? row("Phone", phone) : ""}
  ${row("Channel", order.channel === "POS" ? "POS / Offline" : order.channel === "WHATSAPP" ? "WhatsApp / Online" : order.channel || "-")}
  ${row(
    "Type",
    order.fulfillmentType === "DELIVERY"
      ? "Delivery"
      : order.fulfillmentType === "SERVING"
        ? "Serving"
        : "Pickup",
  )}
  ${row("Pay", `${order.paymentMethod === "COD" ? "Cash" : order.paymentMethod === "ONLINE" ? "Online" : order.paymentMethod || "-"} / ${order.paymentStatus || "-"}`)}
  ${row("Status", order.status)}
  <hr class="rule" />
  ${lines || `<div class="muted">No items</div>`}
  <hr class="rule" />
  ${order.subtotal != null ? row("Subtotal", money(order.subtotal, order.currency)) : ""}
  ${order.discount && Number(order.discount) > 0 ? row("Discount", money(order.discount, order.currency)) : ""}
  ${order.tax && Number(order.tax) > 0 ? row("Tax", money(order.tax, order.currency)) : ""}
  ${order.deliveryFee && Number(order.deliveryFee) > 0 ? row("Delivery", money(order.deliveryFee, order.currency)) : ""}
  <div class="row total"><span>TOTAL</span><span>${esc(money(order.total, order.currency))}</span></div>
  ${
    order.fbr?.sale?.fbrInvoiceNumber
      ? `<hr class="rule" /><div class="center muted">FBR Digital Invoicing System</div>
         <div class="muted">FBR No: ${esc(order.fbr.sale.fbrInvoiceNumber)}</div>
         ${order.fbr.sale.qrDataUrl ? `<div class="center" style="margin-top:8px"><img src="${esc(order.fbr.sale.qrDataUrl)}" width="96" height="96" style="width:1in;height:1in" alt="FBR QR" /></div>` : ""}`
      : order.fbr?.sale?.status
        ? `<hr class="rule" /><div class="center muted">FBR invoice ${esc(order.fbr.sale.status.toLowerCase())}</div>`
        : ""
  }
  ${
    order.fulfillmentType === "DELIVERY" &&
    order.addressSnapshot &&
    typeof order.addressSnapshot.address === "string" &&
    order.addressSnapshot.address
      ? `<hr class="rule" /><div class="muted">Address: ${esc(order.addressSnapshot.address)}</div>`
      : ""
  }
  ${note ? `<hr class="rule" /><div class="muted">Note: ${esc(note)}</div>` : ""}
  <hr class="rule" />
  <div class="center muted">Thank you</div>
  <div class="center muted">*** End of slip ***</div>
  <script>
    window.onload = function () {
      setTimeout(function () {
        window.focus();
        window.print();
      }, 120);
    };
  </script>
</body>
</html>`;
}

export function printOrderReceipt(order: Order) {
  const html = buildReceiptHtml(order);
  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.setAttribute("aria-hidden", "true");
  document.body.appendChild(frame);

  const doc = frame.contentDocument || frame.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(frame);
    const popup = window.open("", "_blank", "noopener,noreferrer,width=420,height=720");
    if (!popup) throw new Error("Popup blocked. Allow popups to print the slip.");
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (frame.parentNode) frame.parentNode.removeChild(frame);
    }, 1000);
  };

  frame.contentWindow?.addEventListener("afterprint", cleanup);
  setTimeout(cleanup, 5000);
}
