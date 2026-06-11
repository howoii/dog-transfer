import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Device } from "../api/types";
import { DeviceIcon } from "./icons";

export function DeviceList({ canManage = false }: { canManage?: boolean }) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["devices"],
    queryFn: () => api.get<{ items: Device[] }>("/api/devices"),
    refetchInterval: 10_000,
  });

  const kick = useMutation({
    mutationFn: (id: string) => api.del(`/api/devices/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["devices"] }),
  });

  const items = query.data?.items ?? [];

  return (
    <section className="card panel">
      <div className="panel-head">
        <span className="panel-title">已连接设备</span>
        <span className="count">{items.length}</span>
      </div>

      {items.length === 0 && <p className="text-dim">暂无已连接设备。</p>}

      <ul className="device-list">
        {items.map((d) => {
          const isDesktop = (d.name ?? "").includes("本机");
          return (
            <li key={d.id} className="device-item">
              <DeviceIcon kind={isDesktop ? "desktop" : "phone"} />
              <div className="device-info">
                <span className="device-name">
                  {d.name || "未知设备"}
                  {d.isCurrent && <span className="tag">本机</span>}
                </span>
                <span className="text-dim device-ip">{d.ip ?? "-"}</span>
              </div>
              {canManage && !d.isCurrent && (
                <button
                  className="icon-btn danger"
                  title="移除设备"
                  onClick={() => kick.mutate(d.id)}
                  disabled={kick.isPending}
                >
                  移除
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
