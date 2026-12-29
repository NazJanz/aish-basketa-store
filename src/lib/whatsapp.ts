const FALLBACK_WHATSAPP_NUMBER = "923311278528";

export function getWhatsAppNumber(): string {
  const raw =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || FALLBACK_WHATSAPP_NUMBER;
  const digitsOnly = raw.replace(/\D/g, "");
  return digitsOnly || FALLBACK_WHATSAPP_NUMBER;
}

export function getWhatsAppUrl(message: string): string {
  const number = getWhatsAppNumber();
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
