import { Alert, Platform } from "react-native";
import { pickImage, uploadToSignedUrl, type Bucket, type PickedImage } from "@/lib/uploads";

type Signer = (fileName: string) => Promise<{ path: string; token: string }>;

/** Ask camera/library → pick → upload to a signed URL. One class for job photos, avatars and documents. */
export class PhotoService {
  /** Lets the user choose camera or library (library only on web). Returns null if cancelled. */
  async choose(title = "Add photo"): Promise<PickedImage | null> {
    const source = Platform.OS === "web" ? "library" : await new Promise<"camera" | "library" | null>((res) =>
      Alert.alert(title, undefined, [{ text: "Take photo", onPress: () => res("camera") }, { text: "Choose from library", onPress: () => res("library") }, { text: "Cancel", style: "cancel", onPress: () => res(null) }]));
    return source ? pickImage(source) : null;
  }
  async upload(bucket: Bucket, img: PickedImage, sign: Signer): Promise<string> {
    const signed = await sign(img.fileName);
    return uploadToSignedUrl(bucket, signed, img);
  }
}
