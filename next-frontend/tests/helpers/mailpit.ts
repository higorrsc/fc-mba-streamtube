import type { APIRequestContext } from "@playwright/test";

interface MailpitAddress {
  Address: string;
  Name?: string;
}

interface MailpitMessageSummary {
  ID: string;
  Created: string;
  To: MailpitAddress[];
  Subject: string;
}

interface MailpitMessagesResponse {
  messages?: MailpitMessageSummary[];
}

interface MailpitMessageDetail {
  ID: string;
  HTML?: string;
  Text?: string;
}

const DEFAULT_MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

export async function waitForEmailLink(
  request: APIRequestContext,
  options: {
    to: string;
    pathPattern: RegExp;
    mailpitUrl?: string;
    timeoutMs?: number;
  },
): Promise<string> {
  const baseUrl = options.mailpitUrl ?? DEFAULT_MAILPIT_URL;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const listRes = await request.get(`${baseUrl}/api/v1/messages?limit=50`);
    if (listRes.ok()) {
      const payload = (await listRes.json()) as MailpitMessagesResponse;
      const match = (payload.messages ?? []).find((msg) =>
        msg.To?.some(
          (recipient) =>
            recipient.Address.toLowerCase() === options.to.toLowerCase(),
        ),
      );

      if (match) {
        const detailRes = await request.get(
          `${baseUrl}/api/v1/message/${match.ID}`,
        );
        if (detailRes.ok()) {
          const detail = (await detailRes.json()) as MailpitMessageDetail;
          const body = `${detail.Text ?? ""}\n${detail.HTML ?? ""}`;
          const linkMatch = body.match(options.pathPattern);
          if (linkMatch) {
            return linkMatch[0];
          }
        }
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  throw new Error(
    `Timed out waiting for email to ${options.to} matching ${options.pathPattern} at ${baseUrl}`,
  );
}
