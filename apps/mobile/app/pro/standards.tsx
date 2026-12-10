import { Card, Screen, Top } from "@/design/kit";
import { Ln } from "@/design/pro";

const ITEMS = [
  ["clock", "Be on time", "Message early if you’re running late."],
  ["user", "Look the part", "Wear your ID and keep a clean uniform."],
  ["cash", "Quote fairly", "Get approval before any extra work."],
  ["lock", "Keep payments in the app", "Never take or ask for cash off-app."],
  ["shieldPlain", "Respect every home", "Protect floors, furniture and privacy."],
  ["alert", "Safety first", "Stop and report anything that feels unsafe."],
] as const;

/** P7m · Pro standards (BF-T-Standards) */
export default function Standards() {
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Pro standards" titleSize={26} sub="What customers expect" fallback="/pro/me" />
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {ITEMS.map(([icon, t, d], i) => <Ln key={t} icon={icon} title={t} sub={d} last={i === ITEMS.length - 1} />)}
      </Card>
    </Screen>
  );
}
