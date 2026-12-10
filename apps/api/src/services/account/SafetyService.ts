import type { EmergencyContactDTO } from "@bluforce/shared";
import type { IEmergencyContactRepository } from "../../repositories/interfaces";
import { BusinessRuleError } from "../../core/errors";
import type { EmergencyContact } from "../../domain/records";

/** Safety center (H7 customer, P7m pro): trusted emergency contacts. */
export class SafetyService {
  constructor(
    private readonly contacts: IEmergencyContactRepository,
    private readonly maxContacts = 5,
  ) {}

  async list(userId: string): Promise<EmergencyContactDTO[]> {
    return (await this.contacts.list(userId)).map(dto);
  }

  async add(
    userId: string,
    input: { name: string; relation: string; phone: string },
  ): Promise<EmergencyContactDTO> {
    if ((await this.contacts.list(userId)).length >= this.maxContacts)
      throw new BusinessRuleError(
        "too_many_contacts",
        `You can save up to ${this.maxContacts} contacts.`,
      );
    return dto(
      await this.contacts.create({
        userId,
        name: input.name,
        relation: input.relation,
        phone: input.phone,
      }),
    );
  }

  remove(userId: string, id: string) {
    return this.contacts.delete(userId, id);
  }
}
const dto = (c: EmergencyContact): EmergencyContactDTO => ({
  id: c.id,
  name: c.name,
  relation: c.relation,
  phone: c.phone,
});
