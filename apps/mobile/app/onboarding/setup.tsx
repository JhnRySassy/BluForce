import { useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { fullNameOf, useOnboarding } from "@/providers/OnboardingContext";
import { errorMessage } from "@/lib/api";
import { signupIntent } from "@/lib/intent";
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

/** A5 · Profile setup (BF-Setup): photo, name, email (optional), referral code. Step 2 of 3. */
export default function Setup() {
  const { profile } = useAuth();
  const { draft, set, finish } = useOnboarding();
  const total = signupIntent.passwordSet ? 2 : 3;
  const [email, setEmail] = useState(profile?.email ?? "");
  const [code, setCode] = useState("");
  const [moreName, setMoreName] = useState(false);
  const [moreRef, setMoreRef] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(
    profile?.avatarUrl ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const referralDone = useRef(false);
  const full = fullNameOf(draft);
  const emailOk = !email.trim() || /.+@.+\..+/.test(email.trim());
  const ok = draft.firstName.trim().length > 0 && draft.lastName.trim().length > 0 && full.length >= 2 && emailOk;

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
      if (code.trim() && !referralDone.current) {
        await account.applyReferral(code.trim());
        referralDone.current = true;
      }
      if (signupIntent.passwordSet) {
        if (draft.customer) router.push("/onboarding/location");
        else await finish();
      } else router.push("/onboarding/password");
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const addLink = (label: string, onPress: () => void) => (
    <Tap
      role="button"
      a11y={label}
      onPress={onPress}
      style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 }}
    >
      <Icon name="plus" size={18} color={C.blue} />
      <T s={14} w={800} c={C.blue}>
        {label}
      </T>
    </Tap>
  );
  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top right={<Lbl>{`2 / ${total}`}</Lbl>}>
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
              width: `${Math.round((2 / total) * 100)}%`,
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
            name={full || profile?.fullName || "?"}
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
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1, gap: 8 }}>
          <Lbl>First name</Lbl>
          <In
            value={draft.firstName}
            onChangeText={(v) => set({ firstName: v })}
            autoComplete="given-name"
            textContentType="givenName"
            accessibilityLabel="First name"
          />
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <Lbl>Last name</Lbl>
          <In
            value={draft.lastName}
            onChangeText={(v) => set({ lastName: v })}
            autoComplete="family-name"
            textContentType="familyName"
            accessibilityLabel="Last name"
          />
        </View>
      </View>
      {moreName ? (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 2, gap: 8 }}>
            <Lbl>Middle name · optional</Lbl>
            <In
              value={draft.middleName}
              onChangeText={(v) => set({ middleName: v })}
              placeholder="e.g. Santos"
              accessibilityLabel="Middle name"
            />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Lbl>Suffix</Lbl>
            <In
              value={draft.suffix}
              onChangeText={(v) => set({ suffix: v })}
              placeholder="Jr., III"
              accessibilityLabel="Suffix"
            />
          </View>
        </View>
      ) : (
        addLink("Add middle name & suffix", () => setMoreName(true))
      )}
      <View style={{ gap: 8 }}>
        <Lbl>Email (for receipts)</Lbl>
        <In
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          accessibilityLabel="Email"
          invalid={!emailOk}
        />
        <T s={12} lh={1.4} mut>
          For receipts and booking updates.
        </T>
      </View>
      {moreRef ? (
        <View style={{ gap: 8 }}>
          <Lbl>Referral code · optional</Lbl>
          <In
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            autoCapitalize="characters"
            placeholder="e.g. BLU-ANA25"
            accessibilityLabel="Referral code"
          />
        </View>
      ) : (
        addLink("I have a referral code", () => setMoreRef(true))
      )}
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 14 }}>
        <T s={12} lh={1.5} mut center>
          By continuing, you agree to our{" "}
          <T
            s={12}
            w={800}
            c={C.blue}
            onPress={() => router.push({ pathname: "/legal", params: { tab: "0" } })}
          >
            Terms
          </T>{" "}
          and{" "}
          <T
            s={12}
            w={800}
            c={C.blue}
            onPress={() => router.push({ pathname: "/legal", params: { tab: "1" } })}
          >
            Privacy Policy
          </T>
          .
        </T>
        <Btn title="Continue" loading={busy} disabled={!ok} onPress={next} />
      </View>
    </Screen>
  );
}
