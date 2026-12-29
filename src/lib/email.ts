import nodemailer from "nodemailer";
import type { OrderStatus, Prisma } from "@prisma/client";
import { formatPkr } from "@/lib/format";
import {
  parseItemCustomConfig,
  parseOrderGiftNote,
  PAYMENT_ACCOUNT_NUMBER,
  PAYMENT_ACCOUNT_TITLE,
  PAYMENT_BANK_NAME,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderPaymentStatus,
  type PaymentMethod,
} from "@/lib/orders";

export const ADMIN_ALERT_EMAIL =
  process.env.ADMIN_EMAIL ||
  process.env.GMAIL_USER ||
  "nazishzafarjan@gmail.com";

function getAdminAlertEmail(): string {
  const envAdmin = process.env.ADMIN_EMAIL?.trim();
  if (envAdmin && envAdmin !== "your_admin_email@gmail.com") {
    return envAdmin;
  }
  const envGmail = process.env.GMAIL_USER?.trim();
  if (envGmail && envGmail !== "your_email@gmail.com") {
    return envGmail;
  }
  return "nazishzafarjan@gmail.com";
}

export interface OrderEmailItem {
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  customConfig: Prisma.JsonValue | null;
}

export interface OrderEmailPayload {
  orderNumber: string;
  status: OrderStatus;
  paymentStatus?: OrderPaymentStatus;
  transactionId?: string | null;
  paymentProofUrl?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  shippingAddress: string;
  giftNote: string | null;
  paymentMethod?: PaymentMethod;
  subtotal: number;
  shippingCost: number;
  totalAmount: number;
  items: OrderEmailItem[];
}

function toAbsoluteUrl(relativeOrAbsoluteUrl: string): string {
  if (/^https?:\/\//i.test(relativeOrAbsoluteUrl)) {
    return relativeOrAbsoluteUrl;
  }
  const baseUrl = (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
  const normalizedPath = relativeOrAbsoluteUrl.startsWith("/")
    ? relativeOrAbsoluteUrl
    : `/${relativeOrAbsoluteUrl}`;
  return `${baseUrl}${normalizedPath}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCustomizationsLines(customConfig: Prisma.JsonValue | null): string[] {
  const parsed = parseItemCustomConfig(customConfig);
  const lines: string[] = [];

  if (parsed.colourTheme) {
    lines.push(`Colour Theme: ${parsed.colourTheme}`);
  }
  for (const sel of parsed.otherSelections) {
    lines.push(`${sel.label}: ${sel.value}`);
  }
  for (const addOn of parsed.addOns) {
    lines.push(`${addOn.name} (+ ${formatPkr(addOn.pricePkr)})`);
  }
  if (parsed.giftMessage) {
    lines.push(`Gift Card Message: "${parsed.giftMessage}"`);
  }

  return lines;
}

function renderItemsHtml(items: OrderEmailItem[]): string {
  return items
    .map((item) => {
      const customLines = formatCustomizationsLines(item.customConfig);
      const customHtml =
        customLines.length > 0
          ? `<div style="margin-top:6px;font-size:12px;color:#6B5E54;line-height:1.5;">${customLines
              .map((line) => `<div>&bull; ${escapeHtml(line)}</div>`)
              .join("")}</div>`
          : "";

      return `
        <tr>
          <td style="padding:14px 12px;border-bottom:1px solid #E8DFD3;vertical-align:top;">
            <div style="font-weight:600;color:#1F1D1B;font-size:14px;">
              ${item.quantity} &times; ${escapeHtml(item.productName)}
            </div>
            <div style="font-size:12px;color:#6B5E54;margin-top:2px;">
              ${escapeHtml(formatPkr(item.unitPrice))} each
            </div>
            ${customHtml}
          </td>
          <td style="padding:14px 12px;border-bottom:1px solid #E8DFD3;vertical-align:top;text-align:right;font-weight:600;color:#1F1D1B;white-space:nowrap;font-size:14px;">
            ${escapeHtml(formatPkr(item.totalPrice))}
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderItemsText(items: OrderEmailItem[]): string {
  return items
    .map((item) => {
      const customLines = formatCustomizationsLines(item.customConfig);
      const header = `- ${item.quantity} x ${item.productName} (${formatPkr(item.unitPrice)} each) = ${formatPkr(item.totalPrice)}`;
      if (customLines.length === 0) return header;
      return `${header}\n  ${customLines.map((l) => `* ${l}`).join("\n  ")}`;
    })
    .join("\n");
}

function buildCustomerReceiptEmail(order: OrderEmailPayload) {
  const parsedNote = parseOrderGiftNote(order.giftNote);
  const paymentLabel = order.paymentMethod
    ? PAYMENT_METHOD_LABELS[order.paymentMethod]
    : parsedNote.paymentMethodLabel;
  const isRaastBank =
    order.paymentMethod === "RAAST_BANK" || parsedNote.isRaastBank;
  const resolvedPaymentStatus: OrderPaymentStatus =
    order.paymentStatus ?? (isRaastBank ? "PENDING_VERIFICATION" : "COD");
  const paymentStatusLabel = PAYMENT_STATUS_LABELS[resolvedPaymentStatus];
  const isPendingVerification =
    order.status === "PENDING" ||
    resolvedPaymentStatus === "PENDING_VERIFICATION";

  const statusBadgeStyle = isPendingVerification
    ? "background:#FEF3C7;border:1px solid #FDE68A;color:#92400E;"
    : "background:#E0F2FE;border:1px solid #BAE6FD;color:#075985;";

  const introParagraphHtml = isPendingVerification
    ? `Your handmade gift basket order <strong>#${escapeHtml(order.orderNumber)}</strong> has been received and is currently <strong>PENDING payment verification</strong>. Once our team verifies your Raast / Bank Transfer, your order will be marked <strong>CONFIRMED</strong>.`
    : `Your handmade gift basket order <strong>#${escapeHtml(order.orderNumber)}</strong> has been confirmed. Here is your complete order receipt:`;

  const raastSectionHtml = isRaastBank
    ? `
      <div style="margin-top:20px;padding:16px;border-radius:12px;background:#FFF8EB;border:1px solid #E5C890;font-size:13px;color:#1F1D1B;line-height:1.6;">
        <div style="font-weight:700;margin-bottom:6px;">Raast / Bank Transfer Instructions</div>
        <div>Please transfer <strong>${escapeHtml(formatPkr(order.totalAmount))}</strong> via Raast / Bank Transfer:</div>
        <div style="margin-top:8px;">
          <strong>Account Title:</strong> ${escapeHtml(PAYMENT_ACCOUNT_TITLE)}<br/>
          <strong>Bank / Wallet:</strong> ${escapeHtml(PAYMENT_BANK_NAME)}<br/>
          <strong>Account / Raast Number:</strong> ${escapeHtml(PAYMENT_ACCOUNT_NUMBER)}
        </div>
        <div style="margin-top:8px;color:#6B5E54;">If you haven&apos;t attached your transfer proof yet, please share your screenshot along with Order <strong>#${escapeHtml(order.orderNumber)}</strong> on WhatsApp to confirm dispatch.</div>
      </div>
    `
    : "";

  const html = `
    <div style="background:#F5EBDD;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2B1015;">
      <div style="max-width:600px;margin:0 auto;background:#FFFAF2;border:1px solid #E3D2B8;border-radius:20px;overflow:hidden;">
        <div style="background:#800020;color:#F5EBDD;padding:28px 28px 24px;text-align:center;">
          <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#B8893B;">Handcrafted Gift Hampers &middot; Pakistan</div>
          <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:28px;font-weight:600;color:#F5EBDD;">Aish Basketa</h1>
        </div>

        <div style="padding:28px;">
          <div style="display:inline-block;padding:5px 14px;border-radius:999px;${statusBadgeStyle}font-size:12px;font-weight:700;letter-spacing:0.6px;">
            ORDER ${escapeHtml(order.status)}
          </div>

          <h2 style="margin:14px 0 6px;font-family:Georgia,serif;font-size:22px;color:#1F1D1B;">
            Thank you for your order, ${escapeHtml(order.customerName)}!
          </h2>
          <p style="margin:0;font-size:14px;color:#6B5E54;line-height:1.6;">
            ${introParagraphHtml}
          </p>

          <table style="width:100%;border-collapse:collapse;margin-top:22px;">
            <thead>
              <tr>
                <th style="text-align:left;padding:10px 12px;border-bottom:2px solid #E8DFD3;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6B5E54;">Item</th>
                <th style="text-align:right;padding:10px 12px;border-bottom:2px solid #E8DFD3;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6B5E54;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${renderItemsHtml(order.items)}
            </tbody>
          </table>

          <div style="margin-top:18px;padding:16px;background:#FAF7F2;border-radius:12px;border:1px solid #E8DFD3;font-size:14px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#6B5E54;">
              <span>Subtotal</span>
              <span style="color:#1F1D1B;font-weight:500;">${escapeHtml(formatPkr(order.subtotal))}</span>
            </div>
            <div style="display:flex;justify-content:space-between;margin-bottom:10px;color:#6B5E54;">
              <span>Delivery Charges</span>
              <span style="color:#1F1D1B;font-weight:500;">${escapeHtml(formatPkr(order.shippingCost))}</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid #E8DFD3;font-size:16px;font-weight:700;color:#96525D;">
              <span>Total Payable</span>
              <span>${escapeHtml(formatPkr(order.totalAmount))}</span>
            </div>
          </div>

          <div style="margin-top:20px;padding:16px;border-radius:12px;border:1px solid #E8DFD3;font-size:13px;line-height:1.6;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6B5E54;font-weight:700;margin-bottom:6px;">Delivery &amp; Payment Details</div>
            <div><strong>Payment Method:</strong> ${escapeHtml(paymentLabel)}</div>
            <div><strong>Payment Status:</strong> ${escapeHtml(paymentStatusLabel)}</div>
            ${order.transactionId ? `<div><strong>Transaction ID / Ref #:</strong> ${escapeHtml(order.transactionId)}</div>` : ""}
            <div><strong>Recipient:</strong> ${escapeHtml(order.customerName)}${order.customerPhone ? ` (${escapeHtml(order.customerPhone)})` : ""}</div>
            <div><strong>Delivery Address:</strong><br/>${escapeHtml(order.shippingAddress).replace(/\n/g, "<br/>")}</div>
            ${parsedNote.notes ? `<div style="margin-top:6px;"><strong>Order Notes:</strong> ${escapeHtml(parsedNote.notes)}</div>` : ""}
          </div>

          ${raastSectionHtml}

          <p style="margin:24px 0 0;font-size:12px;color:#6B5E54;text-align:center;">
            Thank you for choosing Aish Basketa &middot; Crafted with love in Pakistan.
          </p>
        </div>
      </div>
    </div>
  `;

  const text = [
    isPendingVerification
      ? `Aish Basketa — Order Received / Pending Verification (#${order.orderNumber})`
      : `Aish Basketa — Order Confirmed (#${order.orderNumber})`,
    `Status: ${order.status}`,
    `Payment Status: ${paymentStatusLabel}`,
    ``,
    `Thank you for your order, ${order.customerName}!`,
    ``,
    `Items:`,
    renderItemsText(order.items),
    ``,
    `Subtotal: ${formatPkr(order.subtotal)}`,
    `Delivery Charges: ${formatPkr(order.shippingCost)}`,
    `Total Payable: ${formatPkr(order.totalAmount)}`,
    ``,
    `Payment Method: ${paymentLabel}`,
    `Delivery Address:`,
    order.shippingAddress,
    order.customerPhone ? `Phone: ${order.customerPhone}` : "",
    parsedNote.notes ? `Order Notes: ${parsedNote.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    subject: isPendingVerification
      ? `Order Received (Pending Verification) #${order.orderNumber} — Aish Basketa`
      : `Order Confirmed #${order.orderNumber} — Aish Basketa`,
    html,
    text,
  };
}

function buildAdminAlertEmail(order: OrderEmailPayload) {
  const parsedNote = parseOrderGiftNote(order.giftNote);
  const paymentLabel = order.paymentMethod
    ? PAYMENT_METHOD_LABELS[order.paymentMethod]
    : parsedNote.paymentMethodLabel;
  const isRaastBank =
    order.paymentMethod === "RAAST_BANK" || parsedNote.isRaastBank;
  const resolvedPaymentStatus: OrderPaymentStatus =
    order.paymentStatus ?? (isRaastBank ? "PENDING_VERIFICATION" : "COD");
  const paymentStatusLabel = PAYMENT_STATUS_LABELS[resolvedPaymentStatus];
  const isPendingVerification =
    order.status === "PENDING" ||
    resolvedPaymentStatus === "PENDING_VERIFICATION";

  const proofAbsoluteUrl = order.paymentProofUrl
    ? toAbsoluteUrl(order.paymentProofUrl)
    : null;

  const html = `
    <div style="background:#F5EBDD;padding:28px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2B1015;">
      <div style="max-width:620px;margin:0 auto;background:#FFFAF2;border:1px solid #E3D2B8;border-radius:20px;overflow:hidden;">
        <div style="background:#800020;color:#F5EBDD;padding:22px 26px;">
          <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;opacity:0.9;">Aish Basketa Admin Alert</div>
          <h1 style="margin:6px 0 0;font-family:Georgia,serif;font-size:24px;font-weight:600;">
            ${isPendingVerification ? "New Order (Pending Payment Verification)" : "New Order Confirmed"}: #${escapeHtml(order.orderNumber)}
          </h1>
        </div>

        <div style="padding:26px;">
          <div style="padding:14px 16px;border-radius:12px;background:#FAF7F2;border:1px solid #E8DFD3;font-size:13px;line-height:1.7;">
            <div><strong>Order Number:</strong> #${escapeHtml(order.orderNumber)}</div>
            <div><strong>Status:</strong> ${escapeHtml(order.status)}</div>
            <div><strong>Payment Status:</strong> ${escapeHtml(paymentStatusLabel)}</div>
            <div><strong>Customer Name:</strong> ${escapeHtml(order.customerName)}</div>
            <div><strong>Email:</strong> ${escapeHtml(order.customerEmail)}</div>
            <div><strong>Phone / WhatsApp:</strong> ${escapeHtml(order.customerPhone || "Not provided")}</div>
            <div><strong>Payment Method:</strong> ${escapeHtml(paymentLabel)}</div>
            ${order.transactionId ? `<div><strong>Transaction ID / Ref #:</strong> ${escapeHtml(order.transactionId)}</div>` : ""}
            ${proofAbsoluteUrl ? `<div><strong>Payment Screenshot:</strong> <a href="${escapeHtml(proofAbsoluteUrl)}" style="color:#800020;font-weight:600;">View Payment Proof</a></div>` : ""}
            <div><strong>Delivery Address:</strong><br/>${escapeHtml(order.shippingAddress).replace(/\n/g, "<br/>")}</div>
            ${parsedNote.notes ? `<div><strong>Order Notes:</strong> ${escapeHtml(parsedNote.notes)}</div>` : ""}
          </div>
          ${
            proofAbsoluteUrl
              ? `<div style="margin-top:14px;padding:12px;border-radius:12px;background:#FAF7F2;border:1px solid #E8DFD3;">
                  <div style="font-size:12px;font-weight:700;margin-bottom:8px;color:#2B1015;">Attached Payment Screenshot</div>
                  <a href="${escapeHtml(proofAbsoluteUrl)}" target="_blank" rel="noopener noreferrer">
                    <img src="${escapeHtml(proofAbsoluteUrl)}" alt="Payment proof for order #${escapeHtml(order.orderNumber)}" style="max-width:100%;max-height:280px;border-radius:8px;border:1px solid #E3D2B8;display:block;" />
                  </a>
                </div>`
              : ""
          }

          <h2 style="margin:22px 0 8px;font-size:15px;color:#1F1D1B;">Ordered Items (${order.items.length})</h2>
          <table style="width:100%;border-collapse:collapse;">
            <tbody>
              ${renderItemsHtml(order.items)}
            </tbody>
          </table>

          <div style="margin-top:16px;padding:14px 16px;border-radius:12px;background:#FAF7F2;border:1px solid #E8DFD3;font-size:14px;">
            <div>Subtotal: <strong>${escapeHtml(formatPkr(order.subtotal))}</strong></div>
            <div>Delivery Charges: <strong>${escapeHtml(formatPkr(order.shippingCost))}</strong></div>
            <div style="margin-top:6px;font-size:16px;color:#96525D;">
              Total Payable: <strong>${escapeHtml(formatPkr(order.totalAmount))}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const text = [
    isPendingVerification
      ? `NEW PENDING ORDER (VERIFY PAYMENT) — #${order.orderNumber}`
      : `NEW CONFIRMED ORDER ALERT — #${order.orderNumber}`,
    `Status: ${order.status}`,
    `Payment Status: ${paymentStatusLabel}`,
    `Customer: ${order.customerName}`,
    `Email: ${order.customerEmail}`,
    `Phone: ${order.customerPhone || "Not provided"}`,
    `Payment Method: ${paymentLabel}`,
    order.transactionId ? `Transaction ID / Ref #: ${order.transactionId}` : "",
    proofAbsoluteUrl ? `Payment Screenshot: ${proofAbsoluteUrl}` : "",
    `Delivery Address:`,
    order.shippingAddress,
    parsedNote.notes ? `Order Notes: ${parsedNote.notes}` : "",
    ``,
    `Items:`,
    renderItemsText(order.items),
    ``,
    `Subtotal: ${formatPkr(order.subtotal)}`,
    `Delivery Charges: ${formatPkr(order.shippingCost)}`,
    `Total Amount: ${formatPkr(order.totalAmount)}`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    subject: isPendingVerification
      ? `[Verify Payment] Pending Order #${order.orderNumber} — ${formatPkr(order.totalAmount)} (${order.customerName})`
      : `[New Confirmed Order] #${order.orderNumber} — ${formatPkr(order.totalAmount)} (${order.customerName})`,
    html,
    text,
  };
}

export async function sendOrderConfirmationEmails(
  order: OrderEmailPayload
): Promise<void> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.trim();

  if (
    !gmailUser ||
    !gmailAppPassword ||
    gmailUser === "your_email@gmail.com" ||
    gmailAppPassword === "your_16_digit_app_password"
  ) {
    console.warn(
      `[Email] Skipping order emails for #${order.orderNumber}: GMAIL_USER or GMAIL_APP_PASSWORD is not configured in .env.`
    );
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    const fromAddress = `"Aish Basketa" <${gmailUser}>`;
    const adminAlertEmail = getAdminAlertEmail();
    const customerContent = buildCustomerReceiptEmail(order);
    const adminContent = buildAdminAlertEmail(order);

    const [customerResult, adminResult] = await Promise.allSettled([
      transporter.sendMail({
        from: fromAddress,
        to: order.customerEmail,
        subject: customerContent.subject,
        text: customerContent.text,
        html: customerContent.html,
      }),
      transporter.sendMail({
        from: fromAddress,
        to: adminAlertEmail,
        subject: adminContent.subject,
        text: adminContent.text,
        html: adminContent.html,
      }),
    ]);

    if (customerResult.status === "fulfilled") {
      console.info(
        `[Email] Customer receipt sent for #${order.orderNumber} to ${order.customerEmail} (messageId: ${customerResult.value.messageId})`
      );
    } else {
      console.error(
        `[Email] Failed to send customer receipt for #${order.orderNumber} to ${order.customerEmail}:`,
        customerResult.reason
      );
    }

    if (adminResult.status === "fulfilled") {
      console.info(
        `[Email] Admin alert sent for #${order.orderNumber} to ${adminAlertEmail} (messageId: ${adminResult.value.messageId})`
      );
    } else {
      console.error(
        `[Email] Failed to send admin alert for #${order.orderNumber} to ${adminAlertEmail}:`,
        adminResult.reason
      );
    }
  } catch (error) {
    console.error(
      `[Email] Unexpected error sending emails for #${order.orderNumber}:`,
      error
    );
  }
}
