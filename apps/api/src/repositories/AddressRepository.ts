import type { IAddressRepository } from "./interfaces";
import type { Address } from "../domain/records";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";

export class SupabaseAddressRepository
  extends SupabaseRepository
  implements IAddressRepository
{
  async listByUser(userId: string) {
    return this.many<Address>(
      this.unwrap(
        await this.db
          .from("addresses")
          .select("*")
          .eq("user_id", userId)
          .order("is_default", { ascending: false }),
        "listing addresses",
      ),
    );
  }
  async findById(id: string) {
    return (
      toCamel<Address>(
        this.maybe(
          await this.db
            .from("addresses")
            .select("*")
            .eq("id", id)
            .maybeSingle(),
          "loading address",
        ),
      ) ?? null
    );
  }
  async create(a: Omit<Address, "id">) {
    return toCamel<Address>(
      this.unwrap(
        await this.db.from("addresses").insert(toSnake(a)).select("*").single(),
        "saving address",
      ),
    );
  }
  async update(id: string, patch: Partial<Address>) {
    return toCamel<Address>(
      this.unwrap(
        await this.db
          .from("addresses")
          .update(toSnake(patch))
          .eq("id", id)
          .select("*")
          .single(),
        "updating address",
      ),
    );
  }
  async delete(id: string) {
    this.unwrap(
      await this.db.from("addresses").delete().eq("id", id),
      "deleting address",
    );
  }
  async clearDefault(userId: string) {
    this.unwrap(
      await this.db
        .from("addresses")
        .update({ is_default: false })
        .eq("user_id", userId),
      "updating addresses",
    );
  }
}
