import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProSettings } from "@/hooks/usePro";
import { Btn, Card, Chip, ErrorNote, Lbl, Row, Screen, Sheet, T, Tap, Top } from "@/design/kit";
import { ProToggle } from "@/design/pro";
import { C } from "@/design/tokens";

const DAYS = [[1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"], [6, "Saturday"], [0, "Sunday"]] as const;
const HOURS = Array.from({ length: 17 }, (_, i) => `${String(i + 6).padStart(2, "0")}:00`);
const ampm = (t: string) => { const [h, m] = t.split(":").map(Number); return `${((h! + 11) % 12) + 1}:${String(m ?? 0).padStart(2, "0")} ${h! >= 12 ? "PM" : "AM"}`; };
type Slot = { on: boolean; start: string; end: string };

/** P7c · Availability (BF-T-Availability) */
export default function Availability() {
  const qc = useQueryClient();
  const q = useProSettings();
  const [days, setDays] = useState<Record<number, Slot>>({});
  const [brk, setBrk] = useState<{ start: string; end: string } | null>({ start: "12:00", end: "13:00" });
  const [vacation, setVacation] = useState(false);
  const [edit, setEdit] = useState<number | "break" | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const s = q.data; if (!s) return;
    const m: Record<number, Slot> = {};
    for (const [wd] of DAYS) { const a = s.availability.find((x) => x.weekday === wd); m[wd] = a ? { on: true, start: a.startTime.slice(0, 5), end: a.endTime.slice(0, 5) } : { on: !s.availability.length && wd !== 0, start: "08:00", end: "18:00" }; }
    setDays(m); setVacation(s.vacationMode); setBrk(s.breakStart && s.breakEnd ? { start: s.breakStart, end: s.breakEnd } : s.availability.length ? null : { start: "12:00", end: "13:00" });
  }, [q.data]);
  async function save() {
    setBusy(true); setErr(null);
    try {
      await pro.setAvailability({ slots: DAYS.filter(([wd]) => days[wd]?.on).map(([wd]) => ({ weekday: wd, start: days[wd]!.start, end: days[wd]!.end })), breakStart: brk?.start ?? null, breakEnd: brk?.end ?? null, vacationMode: vacation });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["pro-dashboard"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  const cur = edit === "break" ? brk ?? { start: "12:00", end: "13:00" } : edit != null ? days[edit] : null;
  const setCur = (p: Partial<{ start: string; end: string }>) => {
    if (edit === "break") setBrk({ ...(brk ?? { start: "12:00", end: "13:00" }), ...p });
    else if (edit != null) setDays({ ...days, [edit]: { ...days[edit]!, ...p } });
  };
  return (
    <Screen pad={[20, 20, 28]} gap={18}
      overlay={
        <Sheet visible={edit != null} onClose={() => setEdit(null)}>
          <T d s={24}>{edit === "break" ? "Lunch break" : DAYS.find(([wd]) => wd === edit)?.[1]}</T>
          <Lbl>Start</Lbl>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{HOURS.slice(0, -1).map((h) => <Chip key={h} label={ampm(h)} on={cur?.start === h} onPress={() => setCur({ start: h, ...(cur && cur.end <= h ? { end: HOURS[HOURS.indexOf(h) + 1]! } : {}) })} />)}</View>
          <Lbl>End</Lbl>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{HOURS.filter((h) => !cur || h > cur.start).map((h) => <Chip key={h} label={ampm(h)} on={cur?.end === h} onPress={() => setCur({ end: h })} />)}</View>
          {edit === "break" && brk && <Btn kind="pline" title="No break" onPress={() => { setBrk(null); setEdit(null); }} />}
          <Btn kind="volt" title="Done" onPress={() => setEdit(null)} />
        </Sheet>
      }>
      <Top title="Availability" titleSize={26} fallback="/pro/me" />
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {DAYS.map(([wd, n], i) => { const d = days[wd]; return (
          <View key={wd} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, borderBottomWidth: i < DAYS.length - 1 ? 1 : 0, borderBottomColor: C.p2 }}>
            <Tap onPress={() => d?.on && setEdit(wd)} style={{ flex: 1 }} a11y={`${n} hours`}><T s={15} w={700}>{n}</T><T s={12} c={C.pm}>{d?.on ? `${ampm(d.start)} – ${ampm(d.end)}` : "Off"}</T></Tap>
            <ProToggle a11y={n} on={!!d?.on} onPress={() => setDays({ ...days, [wd]: { ...(d ?? { start: "08:00", end: "18:00" }), on: !d?.on } })} />
          </View>
        ); })}
      </Card>
      <Lbl>Breaks</Lbl>
      <Card onPress={() => setEdit("break")} style={{ padding: 14 }}>
        <Row><T s={14}>Lunch</T><T s={14} w={700}>{brk ? `${ampm(brk.start).replace(/ (AM|PM)$/, (m) => (ampm(brk.end).endsWith(m.trim()) ? "" : m))} – ${ampm(brk.end)}` : "No break"}</T></Row>
      </Card>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72 }}>
          <View style={{ flex: 1, gap: 2 }}><T s={15} w={700}>Vacation mode</T><T s={12} lh={1.4} c={C.pm}>Pause all new requests until you turn it off.</T></View>
          <ProToggle a11y="Vacation mode" on={vacation} onPress={() => setVacation(!vacation)} />
        </View>
      </Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save" loading={busy} onPress={save} /></View>
    </Screen>
  );
}
