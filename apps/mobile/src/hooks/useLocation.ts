import * as Location from "expo-location";

export async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export async function reverseGeocode(lat: number, lng: number): Promise<{ line1: string; city: string } | null> {
  const [r] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
  if (!r) return null;
  return { line1: [r.streetNumber, r.street, r.district].filter(Boolean).join(" ") || r.name || "Pinned location", city: r.city ?? r.subregion ?? "" };
}
