import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

/**
 * The flat map illustration from the design (A6 Location, H1 Live tracking, P4 Active job):
 * white streets, a yellow avenue and two blocks on a green-grey ground.
 */
export function MapArt({ height = 470, width = 390, variant = "location" }: { height?: number; width?: number; variant?: "location" | "tracking" | "job" }) {
  const streets = variant === "job"
    ? "M-10 60 L360 30 M-10 150 L360 130 M80 -10 L110 210 M250 -10 L270 210"
    : variant === "tracking"
      ? "M-10 120 L400 60 M-10 300 L400 250 M80 -10 L130 530 M260 -10 L300 530 M-10 450 L400 420"
      : "M-10 120 L400 60 M-10 300 L400 250 M80 -10 L130 480 M260 -10 L300 480 M-10 410 L400 380";
  return (
    <View style={{ position: "absolute", left: 0, top: 0, right: 0, height, backgroundColor: "#DCE3D3", overflow: "hidden" }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice">
        <Path d={streets} stroke="#FFFFFF" strokeWidth={variant === "job" ? 12 : 16} fill="none" />
        {variant !== "job" && <Path d="M0 200 Q200 160 390 210" stroke="#F7E7A6" strokeWidth={22} fill="none" />}
        {variant !== "job" && <Rect x={150} y={90} width={90} height={60} rx={10} fill="#C9D4BE" />}
        {variant !== "job" && <Rect x={20} y={320} width={70} height={50} rx={10} fill="#BFD7E6" />}
      </Svg>
    </View>
  );
}

/** Night teardrop pin with a Volt dot and a soft blue halo (A6). */
export function MapPin() {
  return (
    <View style={{ width: 76, height: 76, alignItems: "center", justifyContent: "center" }}>
      <View style={{ position: "absolute", width: 76, height: 76, borderRadius: 999, backgroundColor: "rgba(47,75,255,.18)", transform: [{ rotate: "-45deg" }], borderBottomLeftRadius: 14 }} />
      <View style={{ width: 56, height: 56, borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomRightRadius: 999, borderBottomLeftRadius: 4, transform: [{ rotate: "-45deg" }], backgroundColor: "#0A1128", alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 18, height: 18, borderRadius: 999, backgroundColor: "#D7FF3A" }} />
      </View>
    </View>
  );
}
