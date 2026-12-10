import { api } from "@/lib/api";
import { AccountService } from "./AccountService";
import { BookingService } from "./BookingService";
import { CatalogService } from "./CatalogService";
import { PhotoService } from "./PhotoService";
import { ProService } from "./ProService";

/** One instance of each client service, all sharing the typed ApiClient (composition root for the app). */
export const catalog = new CatalogService(api);
export const bookings = new BookingService(api);
export const account = new AccountService(api);
export const pro = new ProService(api);
export const photos = new PhotoService();
export { cardTokenizer } from "./PayMongoTokenizer";
