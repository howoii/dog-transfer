import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api/client";
import type { PairResult } from "../api/types";

type Status = "pairing" | "success" | "error";

export function PairPage() {
  const [status, setStatus] = useState<Status>("pairing");
  const [message, setMessage] = useState("");
  const started = useRef(false);

  useEffect(() => {
    // StrictMode 下 effect 会执行两次，用 ref 防重复配对
    if (started.current) return;
    started.current = true;

    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) {
      setStatus("error");
      setMessage("链接缺少配对码，请重新扫描电脑端二维码。");
      return;
    }

    api
      .post<PairResult>("/api/pair", { code })
      .then(() => {
        setStatus("success");
        // 配对成功，跳回主页（带上会话 Cookie）
        window.setTimeout(() => window.location.replace("/"), 600);
      })
      .catch((err: unknown) => {
        setStatus("error");
        if (err instanceof ApiError) {
          setMessage(
            err.code === "PAIR_CODE_EXPIRED"
              ? "二维码已过期，请在电脑端重新生成。"
              : err.code === "PAIR_CODE_INVALID"
                ? "配对码无效，请重新扫描电脑端二维码。"
                : err.message,
          );
        } else {
          setMessage("配对失败，请检查与电脑是否在同一局域网。");
        }
      });
  }, []);

  return (
    <div className="center-note">
      {status === "pairing" && <p>正在配对…</p>}
      {status === "success" && <p>配对成功，正在进入…</p>}
      {status === "error" && (
        <>
          <p className="text-danger">配对失败</p>
          <p className="text-dim">{message}</p>
        </>
      )}
    </div>
  );
}
