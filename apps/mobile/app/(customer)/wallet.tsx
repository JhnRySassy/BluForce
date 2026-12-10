import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PaymentMethodDTO } from "@bluforce/shared";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { pesoWhole, shortDate } from "@/lib/format";
import {
  Btn,
  Card,
  Lbl,
  Row,
  Screen,
  Sheet,
  Skeleton,
  T,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const TILE: Record<string, [string, string, string]> = {
  gcash: [C.blue, C.white, "G"],
  paymaya: [C.go, C.white, "M"],
  card: [C.night, C.white, "V"],
};

/** I4 · Wallet & payment (BF-Wallet) */
export default function Wallet() {
  const qc = useQueryClient();
  const w = useQuery({ queryKey: ["wallet"], queryFn: () => account.wallet() });
  const [sel, setSel] = useState<PaymentMethodDTO | null>(null);
  const refresh = () => {
    setSel(null);
    void qc.invalidateQueries({ queryKey: ["wallet"] });
    void qc.invalidateQueries({ queryKey: ["me-summary"] });
  };
  const setDefault = useMutation({
    mutationFn: (id: string) => account.setDefaultMethod(id),
    onSuccess: refresh,
    onError: (e) => Alert.alert(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => account.removePaymentMethod(id),
    onSuccess: refresh,
    onError: (e) => Alert.alert(errorMessage(e)),
  });
  return (
    <Screen
      refreshing={w.isRefetching}
      onRefresh={() => w.refetch()}
      overlay={
        <Sheet visible={!!sel} onClose={() => setSel(null)}>
          {sel && (
            <>
              <T d s={24}>
                {sel.brand ?? sel.label} •••• {sel.last4}
              </T>
              {!sel.isDefault && (
                <Btn
                  title="Make default"
                  loading={setDefault.isPending}
                  onPress={() => setDefault.mutate(sel.id)}
                />
              )}
              <Btn
                kind="line"
                textColor={C.red}
                title="Remove"
                loading={remove.isPending}
                onPress={() => remove.mutate(sel.id)}
              />
            </>
          )}
        </Sheet>
      }
    >
      <Top fallback="/account">
        <T d s={22}>
          Wallet & payment
        </T>
      </Top>
      <View
        style={{
          padding: 22,
          borderRadius: 28,
          backgroundColor: C.blue,
          gap: 14,
          minHeight: 190,
          overflow: "hidden",
        }}
      >
        <T s={11} w={800} ls={0.12} c={C.infoBg2}>
          BLUFORCE CREDITS
        </T>
        <T d s={44} c={C.white}>
          {w.data ? pesoWhole(w.data.creditsCents) : "—"}
        </T>
        <T s={13} c={C.infoBg2}>
          Applied automatically at checkout
        </T>
      </View>
      <View style={{ gap: 10 }}>
        <Row>
          <Lbl>Payment methods</Lbl>
          <T
            s={14}
            w={800}
            c={C.blue}
            onPress={() => router.push("/add-payment")}
          >
            + Add
          </T>
        </Row>
        {w.isLoading && <Skeleton h={72} />}
        {w.data?.methods.map((m) => {
          const [bg, fg, l] = TILE[m.type] ?? TILE.card!;
          return (
            <Card
              key={m.id}
              onPress={() => setSel(m)}
              style={{ paddingVertical: 14, paddingHorizontal: 16 }}
            >
              <Row>
                <View
                  style={{
                    flexDirection: "row",
                    gap: 12,
                    alignItems: "center",
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: bg,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <T w={800} c={fg}>
                      {m.type === "card" ? (m.brand?.[0] ?? l) : l}
                    </T>
                  </View>
                  <View>
                    <T w={700}>
                      {m.type === "card" ? (m.brand ?? "Card") : m.label}
                    </T>
                    <T s={12} mut>
                      •••• {m.last4}
                      {m.expMonth
                        ? ` · exp ${String(m.expMonth).padStart(2, "0")}/${String(m.expYear).slice(-2)}`
                        : ""}
                    </T>
                  </View>
                </View>
                {m.isDefault ? (
                  <View
                    style={{
                      paddingVertical: 4,
                      paddingHorizontal: 10,
                      borderRadius: 999,
                      backgroundColor: C.night,
                    }}
                  >
                    <T s={11} w={800} c={C.volt}>
                      DEFAULT
                    </T>
                  </View>
                ) : (
                  <Icon name="next" size={18} color={C.night} />
                )}
              </Row>
            </Card>
          );
        })}
        <Card style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
          <Row>
            <View
              style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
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
                <T w={800} c={C.amber}>
                  ₱
                </T>
              </View>
              <T w={700}>Cash after service</T>
            </View>
            <Icon name="next" size={18} color={C.night} />
          </Row>
        </Card>
      </View>
      <View style={{ gap: 10 }}>
        <Lbl>Recent transactions</Lbl>
        <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
          {w.data?.transactions.length === 0 && (
            <T s={14} mut style={{ paddingVertical: 16 }}>
              No transactions yet.
            </T>
          )}
          {w.data?.transactions.map((t, i, arr) => (
            <Row
              key={t.id}
              style={{
                minHeight: 56,
                borderBottomWidth: i < arr.length - 1 ? 1 : 0,
                borderBottomColor: C.muteBg,
              }}
            >
              <View style={{ flex: 1 }}>
                <T s={14} w={700}>
                  {t.title}
                </T>
                <T s={12} mut>
                  {shortDate(t.at)}
                  {t.method !== "credits" ? ` · ${t.subtitle}` : ""}
                </T>
              </View>
              <T s={14} w={700} c={t.amountCents > 0 ? C.ok : C.night}>
                {t.amountCents > 0 ? "+" : "−"}
                {pesoWhole(Math.abs(t.amountCents))}
              </T>
            </Row>
          ))}
        </Card>
      </View>
    </Screen>
  );
}
