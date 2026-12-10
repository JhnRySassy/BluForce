import { pro } from "@/services";
import { LogoutView } from "@/screens/LogoutView";

/** P7l · Log out (BF-T-Logout) */
export default function ProLogout() { return <LogoutView side="pro" onOffline={async () => { await pro.setStatus(false).catch(() => undefined); }} />; }
