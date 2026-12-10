import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { COMMON, HELP_TOPICS, findArticle } from "@/content/help";
import { Btn, Card, In, Lbl, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I6 · Help center (BF-Help) */
export default function Help() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const hits =
    q.trim().length >= 2
      ? HELP_TOPICS.flatMap((t) =>
          t.articles
            .filter((a) =>
              `${a.q} ${a.body.join(" ")}`
                .toLowerCase()
                .includes(q.trim().toLowerCase()),
            )
            .map((a) => ({ t, a })),
        )
      : [];
  return (
    <Screen pad={[20, 20, 32]} gap={18}>
      <Top fallback="/account">
        <T d s={26} flex>
          Help center
        </T>
      </Top>
      <In
        value={q}
        onChangeText={setQ}
        placeholder="Search for help"
        accessibilityLabel="Search help"
        left={<Icon name="search" size={20} color={C.slate} />}
      />
      {hits.length > 0 && (
        <Card style={{ paddingHorizontal: 16 }}>
          {hits.slice(0, 6).map(({ t, a }, i) => (
            <View
              key={a.q}
              style={{
                borderBottomWidth: i < Math.min(hits.length, 6) - 1 ? 1 : 0,
                borderBottomColor: C.muteBg,
              }}
            >
              <T
                s={15}
                w={700}
                style={{ paddingVertical: 18 }}
                onPress={() =>
                  router.push({
                    pathname: "/help-article",
                    params: { topic: t.key, q: a.q },
                  })
                }
              >
                {a.q}
              </T>
            </View>
          ))}
        </Card>
      )}
      <View
        style={{
          borderRadius: 28,
          backgroundColor: C.night,
          padding: 22,
          gap: 14,
        }}
      >
        <Lbl c={C.pFaint}>Talk to us</Lbl>
        <T d s={26} lh={1.1} c={C.white}>
          Real people, 24/7.
        </T>
        <T s={14} lh={1.5} c={C.sub}>
          Chat with BLUFORCE support about a booking, payment or pro.
        </T>
        <Btn
          kind="volt"
          title="Start chat"
          icon="inbox"
          onPress={() => router.push("/support")}
        />
      </View>
      <Lbl>Browse topics</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {HELP_TOPICS.map((t) => (
          <Card
            key={t.key}
            onPress={() =>
              router.push({ pathname: "/help-topic", params: { topic: t.key } })
            }
            style={{ width: "31.3%", gap: 10, padding: 16, minHeight: 92 }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                backgroundColor: C.infoBg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name={t.icon} d={t.d} size={22} color={C.blue} />
            </View>
            <T s={14} w={700}>
              {t.name}
            </T>
          </Card>
        ))}
      </View>
      <Lbl>Common questions</Lbl>
      <View style={{ gap: 10 }}>
        {COMMON.map((c, i) => {
          const a = findArticle(c)?.article;
          return (
            <Card
              key={c}
              onPress={() => setOpen(open === i ? null : i)}
              style={{ paddingVertical: 4, paddingHorizontal: 16 }}
              a11y={c}
            >
              <View style={{ minHeight: 52, justifyContent: "center" }}>
                <T s={14} w={800}>
                  {c}
                </T>
              </View>
              {open === i && a && (
                <T s={14} lh={1.55} c={C.slate} style={{ marginBottom: 14 }}>
                  {a.body.join(" ")}
                </T>
              )}
            </Card>
          );
        })}
      </View>
      <Card
        onPress={() => router.push("/bookings")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 14,
          paddingHorizontal: 16,
          minHeight: 64,
        }}
      >
        <Icon name="flag" size={22} color={C.bad} />
        <T s={15} w={700} c={C.bad} flex>
          Report a problem
        </T>
        <Icon name="next" size={18} color={C.bad} />
      </Card>
    </Screen>
  );
}
