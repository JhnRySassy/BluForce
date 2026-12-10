import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { account, photos, pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProSettings } from "@/hooks/usePro";
import { Avatar, Btn, Chip, ErrorNote, Field, In, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/** P7b · Public profile (BF-T-EditProfile) */
export default function ProProfileEdit() {
  const qc = useQueryClient();
  const { profile, reloadProfile } = useAuth();
  const q = useProSettings(); const s = q.data;
  const [name, setName] = useState(""); const [bio, setBio] = useState(""); const [avatar, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (s) { setName(s.fullName ?? profile?.fullName ?? ""); setBio(s.bio ?? ""); setAvatar(s.avatarUrl); } }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  async function photo() {
    try {
      const img = await photos.choose("Change photo"); if (!img) return;
      let url = "";
      await photos.upload("avatars", img, async (n) => { const r = await account.avatarUploadUrl(n); url = r.publicUrl; return r; });
      setAvatar(url);
    } catch (e) { Alert.alert(errorMessage(e)); }
  }
  async function save() {
    setBusy(true); setErr(null);
    try {
      await pro.updateProfile({ fullName: name.trim(), bio: bio.trim(), ...(avatar && avatar !== s?.avatarUrl ? { avatarUrl: avatar } : {}) });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), reloadProfile()]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Public profile" titleSize={26} fallback="/pro/me" />
      <View style={{ alignItems: "center", gap: 8 }}>
        <View style={{ borderWidth: 3, borderColor: C.volt, borderRadius: 99 }}><Avatar name={name} uri={avatar} size={90} radius={99} bg={C.infoBg} fg={C.blue} fs={34} /></View>
        <Tap onPress={photo} style={{ minHeight: 44, justifyContent: "center" }}><T s={14} w={800} c={C.volt}>Change photo</T></Tap>
      </View>
      <Field label="Display name"><In value={name} onChangeText={setName} /></Field>
      <Field label="About you"><In value={bio} onChangeText={setBio} multiline maxLength={600} placeholder="Your trade, experience and what you’re great at" box={{ minHeight: 120 }} style={{ minHeight: 120 }} /></Field>
      <Lbl>Skills</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(s?.skills ?? []).map((k) => <Chip key={k} label={k} on />)}
        <Chip label="Edit rates" onPress={() => router.push("/pro/rates")} />
      </View>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="pline" title="Preview as customer" onPress={() => profile && router.push({ pathname: "/pro/preview", params: { id: profile.id, preview: "1" } })} />
        <Btn kind="volt" title="Save" loading={busy} disabled={name.trim().length < 2} onPress={save} />
      </View>
    </Screen>
  );
}
