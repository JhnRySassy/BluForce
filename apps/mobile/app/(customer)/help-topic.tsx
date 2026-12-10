import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { HELP_TOPICS } from "@/content/help";
import { Btn, Card, Row, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I6a · Help topic (BF-HelpTopic) */
export default function HelpTopic() {
  const { topic } = useLocalSearchParams<{ topic: string }>();
  const t = HELP_TOPICS.find((x) => x.key === topic) ?? HELP_TOPICS[0]!;
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top
        title={t.name}
        titleSize={26}
        sub={`${t.articles.length} articles`}
        fallback="/help"
      />
      <Card style={{ paddingHorizontal: 16 }}>
        {t.articles.map((a, i) => (
          <Row
            key={a.q}
            style={{
              minHeight: 64,
              borderBottomWidth: i < t.articles.length - 1 ? 1 : 0,
              borderBottomColor: C.muteBg,
            }}
          >
            <T
              s={15}
              w={700}
              lh={1.35}
              flex
              onPress={() =>
                router.push({
                  pathname: "/help-article",
                  params: { topic: t.key, q: a.q },
                })
              }
            >
              {a.q}
            </T>
            <Icon name="next" size={18} color={C.night} />
          </Row>
        ))}
      </Card>
      <Card style={{ padding: 18, gap: 12 }}>
        <T w={700}>Can’t find what you need?</T>
        <Btn
          title="Chat with support"
          icon="help"
          onPress={() => router.push("/support")}
        />
      </Card>
      <View />
    </Screen>
  );
}
