import { useState } from "react";
import { Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { LocationPicker } from "@/screens/LocationPicker";

/** A6 · Location from Home (service address) and Saved addresses (add / edit). */
export default function CustomerLocation() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <LocationPicker
      back="/"
      busy={busy}
      onConfirm={async (a) => {
        setBusy(true);
        try {
          if (edit)
            await account.updateAddress(edit, {
              line1: a.line1,
              city: a.city,
              lat: a.lat,
              lng: a.lng,
            });
          else {
            const list = await account.addresses();
            await account.addAddress({
              label: list.length
                ? list.some((x) => x.label === "Home")
                  ? "Other"
                  : "Home"
                : "Home",
              line1: a.line1,
              city: a.city,
              lat: a.lat,
              lng: a.lng,
              isDefault: true,
            });
          }
          await qc.invalidateQueries({ queryKey: ["addresses"] });
          router.back();
        } catch (e) {
          Alert.alert(errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}
