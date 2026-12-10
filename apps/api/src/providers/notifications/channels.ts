import { Expo, type ExpoPushMessage } from "expo-server-sdk";
import type { Logger } from "../../core/logger";

export interface Recipient {
  userId: string;
  phone: string | null;
  email: string | null;
  pushTokens: string[];
}
export interface OutboundMessage {
  title: string;
  body: string;
  data: Record<string, unknown>;
}
export type ChannelName = "push" | "sms" | "email";

/** One delivery channel. New channels (Viber, WhatsApp…) extend this without changing NotificationService (Open/Closed). */
export abstract class NotificationChannel {
  abstract readonly name: ChannelName;
  abstract send(to: Recipient, msg: OutboundMessage): Promise<void>;
}

export class ExpoPushChannel extends NotificationChannel {
  readonly name = "push" as const;
  private readonly expo: Expo;
  constructor(
    accessToken: string,
    private readonly onInvalidTokens: (tokens: string[]) => Promise<void>,
    private readonly log: Logger,
  ) {
    super();
    this.expo = new Expo(accessToken ? { accessToken } : {});
  }
  async send(to: Recipient, msg: OutboundMessage): Promise<void> {
    const tokens = to.pushTokens.filter((t) => Expo.isExpoPushToken(t));
    if (!tokens.length) return;
    const messages: ExpoPushMessage[] = tokens.map((t) => ({
      to: t,
      title: msg.title,
      body: msg.body,
      data: msg.data,
      sound: "default",
      priority: "high",
    }));
    const invalid: string[] = [];
    for (const chunk of this.expo.chunkPushNotifications(messages)) {
      const tickets = await this.expo.sendPushNotificationsAsync(chunk);
      tickets.forEach((t, i) => {
        if (t.status === "error" && t.details?.error === "DeviceNotRegistered")
          invalid.push(String(chunk[i]?.to));
        else if (t.status === "error")
          this.log.warn({ ticket: t }, "push failed");
      });
    }
    if (invalid.length) await this.onInvalidTokens(invalid);
  }
}

/** Semaphore (PH SMS gateway). */
export class SemaphoreSmsChannel extends NotificationChannel {
  readonly name = "sms" as const;
  constructor(
    private readonly apiKey: string,
    private readonly sender: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
  }
  async send(to: Recipient, msg: OutboundMessage): Promise<void> {
    if (!to.phone) return;
    const res = await this.fetcher("https://api.semaphore.co/api/v4/messages", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        apikey: this.apiKey,
        number: to.phone,
        message: `${msg.title}: ${msg.body}`,
        sendername: this.sender,
      }),
    });
    if (!res.ok) throw new Error(`Semaphore SMS failed with ${res.status}`);
  }
}

export class ResendEmailChannel extends NotificationChannel {
  readonly name = "email" as const;
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
  }
  async send(to: Recipient, msg: OutboundMessage): Promise<void> {
    if (!to.email) return;
    const res = await this.fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        from: this.from,
        to: [to.email],
        subject: msg.title,
        text: msg.body,
      }),
    });
    if (!res.ok) throw new Error(`Resend email failed with ${res.status}`);
  }
}

/** Logs instead of sending; used when a channel has no credentials (development). */
export class LogChannel extends NotificationChannel {
  constructor(
    readonly name: ChannelName,
    private readonly log: Logger,
  ) {
    super();
  }
  async send(to: Recipient, msg: OutboundMessage): Promise<void> {
    this.log.info(
      { channel: this.name, userId: to.userId, title: msg.title },
      "notification (not sent: channel not configured)",
    );
  }
}
