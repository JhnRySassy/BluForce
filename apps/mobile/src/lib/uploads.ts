import * as ImagePicker from "expo-image-picker";
import { supabase } from "./supabase";

export type Bucket = "pro-documents" | "job-photos" | "avatars";
export interface PickedImage { uri: string; fileName: string; mimeType: string }

/** Picks a photo from the camera or library. Returns null if the user cancels. */
export async function pickImage(source: "camera" | "library"): Promise<PickedImage | null> {
  const perm = source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error(source === "camera" ? "Allow camera access in Settings to take a photo." : "Allow photo access in Settings to attach a photo.");
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7, exif: false };
  const res = source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  const a = res.canceled ? null : res.assets[0];
  if (!a) return null;
  return { uri: a.uri, fileName: a.fileName ?? `photo-${Date.now()}.jpg`, mimeType: a.mimeType ?? "image/jpeg" };
}

/** Uploads to a signed upload URL issued by the API (path + token), then returns the storage path. */
export async function uploadToSignedUrl(bucket: Bucket, signed: { path: string; token: string }, img: PickedImage): Promise<string> {
  const body = await (await fetch(img.uri)).arrayBuffer();
  const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(signed.path, signed.token, body, { contentType: img.mimeType, upsert: false });
  if (error) throw new Error("Upload failed. Please try again.");
  return signed.path;
}
