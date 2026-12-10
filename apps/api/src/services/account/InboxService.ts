import type { ConversationDTO, SupportMessageDTO } from "@bluforce/shared";
import type {
  IBookingRepository,
  IMessageRepository,
  IProfileRepository,
  ISupportRepository,
} from "../../repositories/interfaces";
import type { SupportMessage } from "../../domain/records";

/** Inbox (I2, Pro inbox): one conversation per booking plus the BLUFORCE Support thread (I6 "Talk to us"). */
export class InboxService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly messages: IMessageRepository,
    private readonly profiles: IProfileRepository,
    private readonly support: ISupportRepository,
  ) {}

  async conversations(
    userId: string,
    as: "customer" | "pro",
  ): Promise<{ chats: ConversationDTO[]; support: SupportMessageDTO | null }> {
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
    const chats = latest.map((m) => {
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
      };
    });
    const thread = await this.support.list(userId, 200);
    const last = thread[thread.length - 1];
    return { chats, support: last ? supportDTO(last) : null };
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
