import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { QUIZ } from "@/lib/quiz";
import { PButton, PError, PMut, PScreen, PText, PTop } from "@/components/pro";
import { palette } from "@/theme";

/** P1h · Quiz (design: BF-T-Quiz). Graded on the server; pass mark 16/20. */
export default function Quiz() {
  const qc = useQueryClient();
  const [i, setI] = useState(0); const [answers, setAnswers] = useState<(number | null)[]>(() => QUIZ.map(() => null));
  const [result, setResult] = useState<{ score: number; passed: boolean; passScore: number } | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const cur = QUIZ[i]!; const chosen = answers[i]; const last = i === QUIZ.length - 1;

  async function submit() {
    setBusy(true); setErr(null);
    try { const r = await api.post<{ score: number; passed: boolean; passScore: number }>("/pro/application/quiz", { answers }); setResult(r); await qc.invalidateQueries({ queryKey: ["application"] }); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }

  if (result) {
    return (
      <PScreen footer={result.passed ? <PButton title="Back to checklist" onPress={() => router.replace("/pro/verify")} />
        : <><PButton title="Retake the quiz" onPress={() => { setResult(null); setI(0); setAnswers(QUIZ.map(() => null)); }} /><PButton kind="line" title="Review orientation" onPress={() => router.replace("/pro/orientation")} /></>}>
        <View style={{ alignItems: "center", gap: 14, paddingTop: 40 }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: result.passed ? "#0F2A1E" : "#3A2E00", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={result.passed ? "trophy-outline" : "refresh"} size={42} color={result.passed ? "#4ADE80" : "#FFB020"} />
          </View>
          <PText size={56} weight="display">{result.score}/20</PText>
          <PText size={24} weight="display" style={{ textAlign: "center" }}>{result.passed ? "You passed!" : "Almost there"}</PText>
          <PMut size={15} style={{ textAlign: "center" }}>{result.passed ? "Nice work. That step is done." : `You need ${result.passScore} to pass. You can retake it right away.`}</PMut>
        </View>
      </PScreen>
    );
  }

  return (
    <PScreen footer={<><PButton title={last ? "Submit answers" : "Next"} disabled={chosen === null} loading={busy} onPress={() => (last ? submit() : setI(i + 1))} /><PMut size={12} style={{ textAlign: "center" }}>You need to pass to finish verification. You can retake it.</PMut></>}>
      <PTop title="Quiz" sub={`Question ${i + 1} of ${QUIZ.length}`} onBack={() => (i ? setI(i - 1) : router.canGoBack() ? router.back() : router.replace("/pro/verify"))} />
      <View style={{ height: 8, borderRadius: 999, backgroundColor: palette.navy3 }}><View style={{ width: `${((i + 1) / QUIZ.length) * 100}%`, height: "100%", borderRadius: 999, backgroundColor: palette.volt }} /></View>
      <PText size={26} weight="display">{cur.q}</PText>
      <View style={{ gap: 10 }}>
        {cur.options.map((o, idx) => {
          const on = chosen === idx;
          return (
            <Pressable key={o} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setAnswers(answers.map((a, j) => (j === i ? idx : a)))}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18, borderWidth: 1.5, borderColor: on ? palette.volt : palette.navy4, backgroundColor: on ? palette.navy5 : palette.navy2 }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: on ? palette.volt : "#3A4670", backgroundColor: on ? palette.volt : "transparent" }} />
              <PText weight="bold" style={{ flex: 1 }}>{o}</PText>
            </Pressable>
          );
        })}
      </View>
      {err && <PError message={err} />}
    </PScreen>
  );
}
