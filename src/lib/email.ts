import { Resend } from "resend";

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  id: string;
  mode: "resend" | "console";
}

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const from = process.env.EMAIL_FROM || "Handled by Cenvora <noreply@cenvora.co.in>";
  const client = getResendClient();

  if (!client) {
    console.info("[email:console-fallback]", {
      from,
      to: input.to,
      subject: input.subject,
      preview: input.text || input.html.slice(0, 160),
    });
    return {
      id: `console-${Date.now()}`,
      mode: "console",
    };
  }

  const { data, error } = await client.emails.send({
    from,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
  });

  if (error) {
    throw new Error(`Resend email failed: ${error.message}`);
  }

  return {
    id: data?.id ?? `resend-${Date.now()}`,
    mode: "resend",
  };
}
