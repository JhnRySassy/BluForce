import type {
  INotificationRepository,
  IProfileRepository,
} from "../repositories/interfaces";
import type {
  ChannelName,
  NotificationChannel,
} from "../providers/notifications/channels";
import {
  TEMPLATES,
  type TemplateKey,
  type TemplateVars,
} from "../providers/notifications/templates";
import type { Logger } from "../core/logger";
import type { PageQuery, Preferences } from "../domain/records";

/** Which preference switch (P7i / I14) silences the push for a template. The inbox copy is always kept. */
const PREF_FOR: Partial<Record<TemplateKey, keyof Preferences>> = {
  job_request: "notifyJobRequests",
  new_message: "notifyMessages",
  payout_sent: "notifyPayouts",
  payout_on_hold: "notifyPayouts",
};

/** Saves every notification to the inbox (I5 / P2b) and fans it out over the template's channels. */
export class NotificationService {
  private readonly channels: Map<ChannelName, NotificationChannel>;
  constructor(
    private readonly repo: INotificationRepository,
    private readonly profiles: IProfileRepository,
    channels: NotificationChannel[],
    private readonly log: Logger,
  ) {
    this.channels = new Map(channels.map((c) => [c.name, c]));
  }

  async notify(
    userId: string,
    key: TemplateKey,
    vars: TemplateVars = {},
    data: Record<string, unknown> = {},
  ): Promise<void> {
    try {
      const t = TEMPLATES[key](vars as never);
      const payload = { ...data, screen: t.screen, kind: key };
      await this.repo.create({
        userId,
        kind: key,
        title: t.title,
        body: t.body,
        data: payload,
      });
      const [profile, pushTokens] = await Promise.all([
        this.profiles.findById(userId),
        this.repo.listPushTokens(userId),
      ]);
      const pref = PREF_FOR[key];
      const muted = pref ? profile?.preferences?.[pref] === false : false;
      const to = {
        userId,
        phone: profile?.phone ?? null,
        email: profile?.email ?? null,
        pushTokens: muted ? [] : pushTokens,
      };
      await Promise.allSettled(
        t.channels.map(async (name) => {
          const ch = this.channels.get(name);
          if (!ch) return;
          try {
            await ch.send(to, { title: t.title, body: t.body, data: payload });
          } catch (err) {
            this.log.warn(
              { err, channel: name, key },
              "notification channel failed",
            );
          }
        }),
      );
    } catch (err) {
      this.log.error({ err, key, userId }, "notify failed");
    }
  }

  list(userId: string, q: PageQuery) {
    return this.repo.list(userId, q);
  }
  markRead(userId: string, ids: string[] | "all") {
    return this.repo.markRead(userId, ids);
  }
  registerPushToken(userId: string, token: string, platform: string) {
    return this.repo.addPushToken(userId, token, platform);
  }
}
