import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import type { PairCode } from "../api/types";

export function QrPanel() {
  const query = useQuery({
    queryKey: ["pairCode"],
    queryFn: () => api.post<PairCode>("/api/pair-codes"),
    staleTime: 0,
  });

  return (
    <section className="card panel">
      <div className="panel-head">
        <span className="panel-title">扫码加入</span>
      </div>

      {query.isError && (
        <p className="text-danger">二维码生成失败，请确认在电脑本机打开。</p>
      )}

      {query.isLoading && <p className="text-dim">正在生成二维码…</p>}

      {query.data && (
        <div className="qr-block">
          <div className="qr-frame">
            <img src={query.data.qrDataUrl} alt="配对二维码" />
          </div>
          <code className="qr-url">{query.data.url}</code>
          <button
            className="btn btn-ghost btn-block"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
          >
            {query.isFetching ? "生成中…" : "↻ 重新生成"}
          </button>
        </div>
      )}
    </section>
  );
}
