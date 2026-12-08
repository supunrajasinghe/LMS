/** Announcement SMS wording (D-32). Pure: the form shows its length as you type. */
export const ANNOUNCEMENT_SMS_MAX = 306; // two plain SMS segments

export function announcementSms(siteName: string, title: string, body: string): string {
  const text = `${siteName}: ${title.trim()}. ${body.trim().replace(/\s+/g, " ")}`;
  return text.length > ANNOUNCEMENT_SMS_MAX ? `${text.slice(0, ANNOUNCEMENT_SMS_MAX - 3).trimEnd()}...` : text;
}

export const EXPIRY_DAYS = [7, 14, 30, 60] as const;
