import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { QUIZ } from "@/lib/quiz";
import { Bar, Btn, ErrorNote, Screen, T, Tap, Top } from "@/design/kit";
import { Disc } from "@/design/pro";
import { C } from "@/design/tokens";

/** P1h · Quiz (BF-T-Quiz) — graded on the server; retake allowed. */
export default function Quiz() {
  const qc = useQueryClient();
  const [i, setI] = useState(0); const [answers, setAnswers] = useState<(number | null)[]>(() => QUIZ.map(() => null));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ score: number; passed: boolean; passScore: number } | null>(null);
  const q = QUIZ[i]!; const pick = answers[i];
  async function next() {
    if (i < QUIZ.length - 1) { setI(i + 1); return; }
    setBusy(true); setErr(null);
    try { const r = await pro.submitQuiz(answers.map((a) => a ?? 0)); setResult(r); await qc.invalidateQueries({ queryKey: ["application"] }); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  if (result) {
    return (
      <Screen pad={[20, 20, 28]} gap={18}>
        <View style={{ alignItems: "center", gap: 14, paddingTop: 24 }}>
          <Disc icon={result.passed ? "checkCircle" : "alert"} bg={result.passed ? C.volt : "#3B1417"} fg={result.passed ? C.night : "#FF8A90"} />
          <T d s={30} lh={1.08} center>{result.passed ? "You passed!" : "Almost there"}</T>
          <T s={15} lh={1.55} c={C.pm} center style={{ maxWidth: 310 }}>You scored {result.score} of {QUIZ.length}. {result.passed ? "Submit your application for review." : `You need ${result.passScore} to pass. Review the orientation and try again.`}</T>
        </View>
        <View style={{ marginTop: "auto", gap: 10 }}>
          {result.passed ? <Btn kind="volt" title="Back to my checklist" onPress={() => router.replace("/pro/verify")} />
            : <Btn kind="volt" title="Retake the quiz" onPress={() => { setResult(null); setI(0); setAnswers(QUIZ.map(() => null)); }} />}
          {!result.passed && <Btn kind="pline" title="Watch the orientation" onPress={() => router.replace("/pro/orientation")} />}
        </View>
      </Screen>
    );
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Quiz" titleSize={26} sub={`Question ${i + 1} of ${QUIZ.length}`} onBack={i ? () => setI(i - 1) : undefined} fallback="/pro/verify" />
      <Bar pct={((i + 1) / QUIZ.length) * 100} h={8} />
      <T d s={28} lh={1.12} w={700}>{q.q}</T>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {q.options.map((o, k) => {
          const on = pick === k;
          return (
            <Tap key={o} role="radio" a11y={o} onPress={() => setAnswers(answers.map((a, j) => (j === i ? k : a)))}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 18, borderWidth: 1.5, borderColor: on ? C.volt : C.p3, backgroundColor: on ? "#1F2A4D" : C.p1 }}>
              <View style={{ width: 24, height: 24, borderRadius: 99, borderWidth: 2, borderColor: on ? C.volt : "#3A4670", backgroundColor: on ? C.volt : "transparent" }} />
              <T s={15} w={700} lh={1.35} flex>{o}</T>
            </Tap>
          );
        })}
      </View>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="volt" title={i === QUIZ.length - 1 ? "Finish quiz" : "Next"} disabled={pick == null} loading={busy} onPress={next} />
        <T s={12} c={C.pm} center>You need to pass to finish verification. You can retake it.</T>
      </View>
    </Screen>
  );
}
