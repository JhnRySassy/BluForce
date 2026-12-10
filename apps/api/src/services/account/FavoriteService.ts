import type { ProCardDTO } from "@bluforce/shared";
import type {
  IFavoriteRepository,
  IProRepository,
  IProfileRepository,
} from "../../repositories/interfaces";
import { assertFound } from "../../core/errors";

/** Favorite pros (H5 "Save as a favorite", I3 · Favorite pros). */
export class FavoriteService {
  constructor(
    private readonly favorites: IFavoriteRepository,
    private readonly pros: IProRepository,
    private readonly profiles: IProfileRepository,
  ) {}

  ids(customerId: string) {
    return this.favorites.listProIds(customerId);
  }

  async list(customerId: string): Promise<ProCardDTO[]> {
    const ids = await this.favorites.listProIds(customerId);
    const [profiles, pros] = await Promise.all([
      this.profiles.findByIds(ids),
      Promise.all(ids.map((id) => this.pros.findProfile(id))),
    ]);
    return ids.flatMap((id, i) => {
      const p = pros[i];
      const prof = profiles.find((x) => x.id === id);
      if (!p || p.verificationStatus !== "approved") return [];
      return [
        {
          id,
          fullName: prof?.fullName ?? "BLUFORCE Pro",
          avatarUrl: prof?.avatarUrl ?? null,
          specialty: "Verified pro",
          verified: true,
          ratingAvg: p.ratingAvg,
          ratingCount: p.ratingCount,
          completedJobs: p.completedJobs,
          distanceKm: null,
          isOnline: p.isOnline,
          priceCents: null,
          yearsExperience: p.yearsExperience,
        },
      ];
    });
  }

  async add(customerId: string, proId: string) {
    assertFound(await this.pros.findProfile(proId), "Pro");
    await this.favorites.add(customerId, proId);
  }
  remove(customerId: string, proId: string) {
    return this.favorites.remove(customerId, proId);
  }
}
