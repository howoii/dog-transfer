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
    <section className="card">
      <div className="card-title">
        <span>扫码加入</span>
        <button
          className="btn btn-ghost"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
        >
          {query.isFetching ? "生成中…" : "重新生成"}
        </button>
      </div>

      {query.isError && (
        <p className="text-danger">二维码生成失败，请确认在电脑本机打开。</p>
      )}

      {query.data && (
        <div className="qr-wrap">
          <img className="qr-img" src={query.data.qrDataUrl} alt="配对二维码" />
          <div className="qr-meta">
            <p className="text-dim">手机扫码，或在手机浏览器打开：</p>
            <code className="qr-url">{query.data.url}</code>
            <p className="text-dim">
              有效期至 {new Date(query.data.expiresAt).toLocaleTimeString()}
            </p>
          </div>
        </div>
      )}

      {query.isLoading && <p className="text-dim">正在生成二维码…</p>}
    </section>
  );
}
