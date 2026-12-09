import { useState } from "react";
import { Alert, Platform } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { pickImage, uploadToSignedUrl } from "@/lib/uploads";

export type DocType = "government_id" | "selfie" | "nbi_clearance" | "certificate";

/** Photo → signed upload URL → private storage → register the document on the application. */
export function useDocUpload() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function upload(type: DocType, slot: string = type, prefer: "camera" | "library" | "ask" = "ask") {
    setError(null);
    const source = prefer !== "ask" || Platform.OS === "web" ? (prefer === "ask" ? "library" : prefer) : await new Promise<"camera" | "library" | null>((res) =>
      Alert.alert("Add photo", undefined, [{ text: "Take photo", onPress: () => res("camera") }, { text: "Choose from library", onPress: () => res("library") }, { text: "Cancel", style: "cancel", onPress: () => res(null) }]));
    if (!source) return false;
    try {
      const img = await pickImage(source);
      if (!img) return false;
      setBusy(slot);
      const contentType = /^image\/(jpeg|png|webp)$|^application\/pdf$/.test(img.mimeType) ? img.mimeType : "image/jpeg";
      const signed = await api.post<{ path: string; token: string }>("/pro/application/documents/upload-url", { type, fileName: img.fileName, contentType });
      const path = await uploadToSignedUrl("pro-documents", signed, img);
      await api.post("/pro/application/documents", { type, storagePath: path });
      await qc.invalidateQueries({ queryKey: ["application"] });
      return true;
    } catch (e) { setError(errorMessage(e)); return false; } finally { setBusy(null); }
  }
  return { upload, busy, error };
}

export const hasDoc = (docs: { type: string; status: string }[] | undefined, type: string) => !!docs?.some((d) => d.type === type && d.status !== "rejected");
