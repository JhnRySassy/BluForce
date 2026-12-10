import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { useOnboarding } from "@/providers/OnboardingContext";
import { errorMessage } from "@/lib/api";
import { account, photos } from "@/services";
import {
  Avatar,
  Btn,
  ErrorNote,
  H,
  In,
  Lbl,
  Screen,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** A5 · Profile setup (BF-Setup) */
export default function Setup() {
  const { profile } = useAuth();
  const { draft, set, finish } = useOnboarding();
  const [email, setEmail] = useState(profile?.email ?? "");
  const [code, setCode] = useState("");
  const [avatar, setAvatar] = useState<string | null>(
    profile?.avatarUrl ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const steps = draft.customer ? 3 : 2;

  async function pickPhoto() {
    try {
      const img = await photos.choose("Add a photo");
      if (!img) return;
      let url = "";
      await photos.upload("avatars", img, async (name) => {
        const r = await account.avatarUploadUrl(name);
        url = r.publicUrl;
        return r;
      });
      setAvatar(url);
      await account.update({ avatarUrl: url });
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  async function next() {
    setErr(null);
    setBusy(true);
    try {
      if (email.trim() && email.trim() !== profile?.email)
        await account.update({ email: email.trim() });
      if (code.trim()) await account.applyReferral(code.trim());
      if (draft.customer) router.push("/onboarding/location");
      else await finish();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top right={<Lbl>{`2 / ${steps}`}</Lbl>}>
        <View
          style={{
            flex: 1,
            height: 6,
            borderRadius: 999,
            backgroundColor: C.muteBg,
          }}
        >
          <View
            style={{
              width: `${Math.round((2 / steps) * 100)}%`,
              height: "100%",
              borderRadius: 999,
              backgroundColor: C.blue,
            }}
          />
        </View>
      </Top>
      <H s={36} lh={1.02}>
        Nice to meet you.
      </H>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <Tap a11y="Add a photo" onPress={pickPhoto}>
          <Avatar
            name={draft.fullName || profile?.fullName || "?"}
            uri={avatar}
            size={84}
            radius={28}
            bg={C.infoBg}
            fg={C.blue}
            fs={30}
          />
          <View
            style={{
              position: "absolute",
              right: -6,
              bottom: -6,
              width: 32,
              height: 32,
              borderRadius: 999,
              backgroundColor: C.night,
              borderWidth: 3,
              borderColor: C.white,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="camera" size={16} color={C.volt} />
          </View>
        </Tap>
        <T s={14} lh={1.5} mut>
          {"Add a photo so pros\nknow who to look for."}
        </T>
      </View>
      <View style={{ gap: 8 }}>
        <Lbl>Full name</Lbl>
        <In
          value={draft.fullName}
          onChangeText={(v) => set({ fullName: v })}
          autoComplete="name"
          textContentType="name"
          placeholder="Juan Dela Cruz"
        />
      </View>
      <View style={{ gap: 8 }}>
        <Lbl>Email (for receipts)</Lbl>
        <In
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          textContentType="emailAddress"
          placeholder="juan.dc@gmail.com"
        />
      </View>
      {draft.customer && (
        <View style={{ gap: 8 }}>
          <Lbl>Referral code · optional</Lbl>
          <In
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            autoCapitalize="characters"
            placeholder="e.g. BLU-ANA25"
          />
        </View>
      )}
      {err && <ErrorNote message={err} />}
      <Btn
        title="Continue"
        style={{ marginTop: "auto" }}
        loading={busy}
        disabled={draft.fullName.trim().length < 2}
        onPress={next}
      />
    </Screen>
  );
}
