import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { HELP_TOPICS } from "@/content/help";
import { Card, Chip, Lbl, Row, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I6b · Help article (BF-HelpArticle) */
export default function HelpArticle() {
  const { topic, q } = useLocalSearchParams<{ topic: string; q: string }>();
  const t = HELP_TOPICS.find((x) => x.key === topic) ?? HELP_TOPICS[0]!;
  const a = t.articles.find((x) => x.q === q) ?? t.articles[0]!;
  const [vote, setVote] = useState<"yes" | "no" | null>(null);
  const related = t.articles.filter((x) => x.q !== a.q).slice(0, 2);
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title={t.name} titleSize={26} fallback="/help" />
      <T d s={30} lh={1.1} w={700}>
        {a.q}
      </T>
      <View style={{ gap: 14 }}>
        {a.body.map((p) => (
          <T key={p} s={15} lh={1.65} c="#2D3550">
            {p}
          </T>
        ))}
      </View>
      <Card style={{ padding: 18, gap: 12 }}>
        <T w={700}>{vote ? "Thanks for the feedback!" : "Was this helpful?"}</T>
        {!vote && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Chip label="Yes" onPress={() => setVote("yes")} />
            <Chip
              label="No"
              onPress={() => {
                setVote("no");
                router.push("/support");
              }}
            />
          </View>
        )}
      </Card>
      {related.length > 0 && (
        <>
          <Lbl>Related</Lbl>
          <Card style={{ paddingHorizontal: 16 }}>
            {related.map((r, i) => (
              <Row
                key={r.q}
                style={{
                  minHeight: 56,
                  borderBottomWidth: i < related.length - 1 ? 1 : 0,
                  borderBottomColor: C.muteBg,
                }}
              >
                <T
                  s={14}
                  w={700}
                  flex
                  onPress={() =>
                    router.replace({
                      pathname: "/help-article",
                      params: { topic: t.key, q: r.q },
                    })
                  }
                >
                  {r.q}
                </T>
                <Icon name="next" size={18} color={C.night} />
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
