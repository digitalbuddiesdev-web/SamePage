const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u00AD]/g;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Strips invisible zero-width and control characters used to bypass guardrails or spoof text.
 */
export function sanitizePlainText(input: string, maxLength = 500): string {
  return input
    .replace(ZERO_WIDTH_RE, "")
    .replace(CONTROL_CHARS_RE, "")
    .trim()
    .slice(0, maxLength);
}

/**
 * Detects direct or obfuscated contact details (emails, phones, social handles, URLs)
 * inside anonymous 7-minute rooms and instant chats.
 */
export function detectContactDetail(rawInput: string): string | null {
  const cleaned = sanitizePlainText(rawInput, 1000);
  const compact = cleaned.replace(/\s+/g, " ");
  const noSpaces = cleaned.replace(/[\s._-]+/g, "");

  // Emails (including obfuscated "at" / "dot")
  if (
    /[^\s@]+@[^\s@]+\.[^\s@]{2,}/i.test(compact) ||
    /\b[a-z0-9._%+-]+\s*(?:\[at\]|\(at\)|@)\s*[a-z0-9.-]+\s*(?:\[dot\]|\(dot\)|\.)\s*[a-z]{2,}\b/i.test(compact)
  ) {
    return "Email addresses stay private until you both choose to reveal.";
  }

  // Phone numbers (including spaced/dashed 10+ digit sequences or Hindi/word digits)
  const digitsOnly = noSpaces.replace(/\D/g, "");
  if (/(?:\+?\d[\s().-]*){10,}/.test(compact) || digitsOnly.length >= 10) {
    return "Phone numbers stay private until mutual reveal.";
  }

  // External links, messaging apps, and social handles
  if (
    /https?:\/\/|www\.|instagram\.com|instagr\.am|t\.me|telegram\.me|wa\.me|whatsapp|snapchat|discord\.gg/i.test(
      compact
    ) ||
    /(?:^|\s)@[a-z0-9_.]{3,30}\b/i.test(compact) ||
    /\b(?:ig|insta|snap|tg|telegram)\s*[:=\-]\s*[a-z0-9_.]{2,}/i.test(compact)
  ) {
    return "External links and social handles are held back until mutual reveal.";
  }

  return null;
}
