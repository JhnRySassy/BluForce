import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { account, photos } from "@/services";
import { errorMessage } from "@/lib/api";
import {
  Avatar,
  Btn,
  Card,
  ErrorNote,
  Field,
  In,
  Screen,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I11 · Edit profile (BF-EditProfile) */
export default function EditProfile() {
  const { profile, setProfile, switchMode } = useAuth();
  const parts = (profile?.fullName ?? "").trim().split(/\s+/);
  const [first, setFirst] = useState(
    parts.slice(0, -1).join(" ") || parts[0] || "",
  );
  const [last, setLast] = useState(
    parts.length > 1 ? parts[parts.length - 1]! : "",
  );
  const [email, setEmail] = useState(profile?.email ?? "");
  const [avatar, setAvatar] = useState(profile?.avatarUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function changePhoto() {
    try {
      const img = await photos.choose("Change photo");
      if (!img) return;
      let url = "";
      await photos.upload("avatars", img, async (n) => {
        const r = await account.avatarUploadUrl(n);
        url = r.publicUrl;
        return r;
      });
      setAvatar(url);
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }
  async function save() {
    setBusy(true);
    setErr(null);
    try {
      const p = await account.update({
        fullName: `${first.trim()} ${last.trim()}`.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(avatar && avatar !== profile?.avatarUrl
          ? { avatarUrl: avatar }
          : {}),
      });
      setProfile(p);
      router.back();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Edit profile" titleSize={26} fallback="/account" />
      <View style={{ alignItems: "center", gap: 8 }}>
        <View style={{ borderWidth: 3, borderColor: C.blue, borderRadius: 99 }}>
          <Avatar
            name={profile?.fullName}
            uri={avatar}
            size={90}
            radius={99}
            bg={C.infoBg}
            fg={C.blue}
            fs={34}
          />
        </View>
        <Tap
          onPress={changePhoto}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <T s={14} w={800} c={C.blue}>
            Change photo
          </T>
        </Tap>
      </View>
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Field label="First name">
              <In
                value={first}
                onChangeText={setFirst}
                textContentType="givenName"
              />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Last name">
              <In
                value={last}
                onChangeText={setLast}
                textContentType="familyName"
              />
            </Field>
          </View>
        </View>
        <Field label="Mobile number">
          <In
            value={(profile?.phone ?? "").replace(
              /^\+63(\d{3})(\d{3})(\d{4})$/,
              "+63 $1 $2 $3",
            )}
            editable={false}
            box={{ backgroundColor: "#F7F7F2" }}
            placeholder="Add a mobile number"
            right={
              <T
                s={14}
                w={800}
                c={C.blue}
                onPress={() => router.push("/security")}
              >
                Change
              </T>
            }
          />
          {profile?.phone ? (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Icon name="check" size={14} color={C.ok} width={3} />
              <T s={12} w={800} c={C.ok}>
                Verified
              </T>
            </View>
          ) : null}
        </Field>
        <Field label="Email (optional)">
          <In
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="you@email.com"
          />
        </Field>
      </View>
      {!profile?.isPro && (
        <Card
          onPress={() =>
            void switchMode("pro").catch((e) => Alert.alert(errorMessage(e)))
          }
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 16,
            minHeight: 72,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: C.warnBg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="tool" size={22} color={C.warn} />
          </View>
          <View style={{ flex: 1 }}>
            <T w={700}>Want to earn too?</T>
            <T s={13} mut>
              Become a pro with the same account
            </T>
          </View>
          <Icon name="next" size={18} color={C.night} />
        </Card>
      )}
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}>
        <Btn
          title="Save changes"
          loading={busy}
          disabled={first.trim().length < 1}
          onPress={save}
        />
      </View>
    </Screen>
  );
}
