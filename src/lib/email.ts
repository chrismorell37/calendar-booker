import { Resend } from "resend";

export type HostBookingEmailInput = {
  to: string;
  guestName: string;
  guestEmail: string;
  guestEmails?: string[];
  notes?: string | null;
  summary: string;
  start: Date;
  end: Date;
  timezone: string;
  hangoutLink?: string | null;
  htmlLink?: string | null;
  pending?: boolean;
};

function formatWhen(start: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(start);
}

/** Send a host alert email via Resend. No-ops if RESEND_API_KEY is unset. */
export async function sendHostBookingEmail(
  input: HostBookingEmailInput,
): Promise<{ sent: boolean; skippedReason?: string }> {
  const to = input.to.trim();
  if (!to) {
    return { sent: false, skippedReason: "no notify email configured" };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    console.warn(
      "RESEND_API_KEY is not set; skipping host booking email. Add it in Vercel Production env.",
    );
    return { sent: false, skippedReason: "RESEND_API_KEY not set" };
  }

  const from =
    process.env.EMAIL_FROM?.trim() ||
    "Calendar Booker <onboarding@resend.dev>";

  const durationMins = Math.round(
    (input.end.getTime() - input.start.getTime()) / 60_000,
  );
  const when = formatWhen(input.start, input.timezone);

  const lines = [
    input.pending
      ? "A new meeting was booked, but the calendar invite is still pending (Google was unavailable)."
      : "A new meeting was booked on your booking page.",
    "",
    `Title: ${input.summary}`,
    `When: ${when}`,
    `Duration: ${durationMins} minutes`,
    `Guest: ${input.guestName} <${input.guestEmail}>`,
  ];
  if (input.guestEmails?.length) {
    lines.push(`Additional guests: ${input.guestEmails.join(", ")}`);
  }
  if (input.notes?.trim()) {
    lines.push(`Notes: ${input.notes.trim()}`);
  }
  if (input.hangoutLink) {
    lines.push(`Meet: ${input.hangoutLink}`);
  }
  if (input.htmlLink) {
    lines.push(`Calendar: ${input.htmlLink}`);
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: [to],
    subject: input.pending
      ? `Pending booking: ${input.summary}`
      : `New booking: ${input.summary}`,
    text: lines.join("\n"),
  });

  if (error) {
    throw new Error(error.message || "Failed to send host booking email");
  }

  return { sent: true };
}
