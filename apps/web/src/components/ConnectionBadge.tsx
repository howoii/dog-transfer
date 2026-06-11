import { useConnectionStore } from "../store/connectionStore";

const LABEL: Record<string, string> = {
  connecting: "连接中",
  connected: "已连接",
  disconnected: "已断开",
};

export function ConnectionBadge() {
  const status = useConnectionStore((s) => s.status);
  return (
    <span className={`conn-badge conn-${status}`}>
      <span className="conn-dot" />
      {LABEL[status]}
    </span>
  );
}
