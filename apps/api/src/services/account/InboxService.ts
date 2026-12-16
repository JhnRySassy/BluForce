import type { ConversationDTO, SupportMessageDTO } from "@bluforce/shared";
import type {
  IBookingRepository,
  IMessageRepository,
  IProfileRepository,
  ISupportRepository,
  IChatReadRepository,
} from "../../repositories/interfaces";
import type { SupportMessage } from "../../domain/records";

/** Inbox (I2, Pro inbox): one row per person (their newest booking's chat) plus the BLUFORCE Support thread (I6 "Talk to us"). */
export class InboxService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly messages: IMessageRepository,
    private readonly profiles: IProfileRepository,
    private readonly support: ISupportRepository,
    private readonly reads: IChatReadRepository,
  ) {}

  markRead(userId: string, thread: string) {
    return this.reads.mark(userId, thread);
  }

  async conversations(
    userId: string,
    as: "customer" | "pro",
  ): Promise<{
    chats: ConversationDTO[];
    support: SupportMessageDTO | null;
    supportUnread: boolean;
  }> {
    const res = await this.bookings.list({
      ...(as === "pro" ? { proId: userId } : { customerId: userId }),
      page: 1,
      pageSize: 50,
    });
    const withPro = res.items.filter((b) => b.proId);
    const latest = await this.messages.latestByBookings(
      withPro.map((b) => b.id),
    );
    const others = await this.profiles.findByIds([
      ...new Set(withPro.map((b) => (as === "pro" ? b.customerId : b.proId!))),
    ]);
    // `latest` is newest-first; keep only the newest conversation per person so rebooking
    // the same pro doesn't create a second row.
    const seenOther = new Set<string>();
    const newestPerPerson = latest.filter((m) => {
      const b = withPro.find((x) => x.id === m.bookingId);
      if (!b) return false;
      const otherId = as === "pro" ? b.customerId : b.proId!;
      if (seenOther.has(otherId)) return false;
      seenOther.add(otherId);
      return true;
    });
    const readAt = await this.reads.list(userId);
    const isUnread = (thread: string, fromOther: boolean, at: string) =>
      fromOther && (!readAt[thread] || new Date(at) > new Date(readAt[thread]));
    const chats = newestPerPerson.map((m) => {
      const b = withPro.find((x) => x.id === m.bookingId)!;
      const other = others.find(
        (p) => p.id === (as === "pro" ? b.customerId : b.proId),
      );
      const name =
        as === "pro"
          ? shortName(other?.fullName ?? null)
          : (other?.fullName ?? null);
      return {
        bookingId: b.id,
        name: name ?? (as === "pro" ? "Customer" : "Your pro"),
        avatarUrl: other?.avatarUrl ?? null,
        lastMessage: m.body,
        at: m.createdAt,
        mine: m.senderId === userId,
        unread: isUnread(`booking:${b.id}`, m.senderId !== userId, m.createdAt),
      };
    });
    const thread = await this.support.list(userId, 200);
    const last = thread[thread.length - 1];
    return {
      chats,
      support: last ? supportDTO(last) : null,
      supportUnread: last ? isUnread("support", last.fromSupport, last.createdAt) : false,
    };
  }

  /** Admin: every customer/pro who wrote to support, newest first. */
  async adminThreads(): Promise<SupportThreadSummary[]> {
    const latest = await this.support.latestPerUser(100);
    const people = await this.profiles.findByIds(latest.map((m) => m.userId));
    return latest.map((m) => {
      const p = people.find((x) => x.id === m.userId);
      return {
        userId: m.userId,
        name: p?.fullName ?? null,
        email: p?.email ?? null,
        phone: p?.phone ?? null,
        lastMessage: m.body,
        fromSupport: m.fromSupport,
        at: m.createdAt,
      };
    });
  }

  /** Admin: a reply is stored as a support-side message in that user's thread. */
  async adminReply(
    adminId: string,
    userId: string,
    body: string,
  ): Promise<SupportMessageDTO[]> {
    await this.support.create({
      userId,
      fromSupport: true,
      authorId: adminId,
      body,
    });
    return this.supportThread(userId);
  }

  async supportThread(userId: string): Promise<SupportMessageDTO[]> {
    return (await this.support.list(userId, 200)).map(supportDTO);
  }

  /** The first message gets an automatic acknowledgement so the user knows a person will answer here. */
  async sendToSupport(
    userId: string,
    body: string,
  ): Promise<SupportMessageDTO[]> {
    const before = await this.support.list(userId, 1);
    await this.support.create({
      userId,
      fromSupport: false,
      authorId: userId,
      body,
    });
    if (!before.length)
      await this.support.create({
        userId,
        fromSupport: true,
        authorId: null,
        body: "Thanks for reaching out! A BLUFORCE agent will reply here shortly. For emergencies, call 911 first.",
      });
    return this.supportThread(userId);
  }
}
export interface SupportThreadSummary {
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  lastMessage: string;
  fromSupport: boolean;
  at: string;
}
const supportDTO = (m: SupportMessage): SupportMessageDTO => ({
  id: m.id,
  fromSupport: m.fromSupport,
  body: m.body,
  createdAt: m.createdAt,
});
const shortName = (n: string | null) => {
  if (!n) return null;
  const [f, l] = n.trim().split(/\s+/);
  return l ? `${f} ${l[0]}.` : (f ?? null);
};
