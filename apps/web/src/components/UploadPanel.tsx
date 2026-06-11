import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Uppy from "@uppy/core";
import Tus from "@uppy/tus";
import Dashboard from "@uppy/react/dashboard";
import "@uppy/core/css/style.min.css";
import "@uppy/dashboard/css/style.min.css";

function createUppy() {
  return new Uppy({ autoProceed: false }).use(Tus, {
    endpoint: "/api/uploads",
    withCredentials: true,
    retryDelays: [0, 1000, 3000, 5000, 10000],
    // 不设置 chunkSize：使用 tus 默认的单请求流式上传整个文件。
    // 移动端（尤其 iOS Safari）在同一 keep-alive 连接上串行发送多个分片 PATCH 时，
    // 后续请求容易卡住（需暂停/继续重建连接才恢复）。单请求流式上传可规避该问题，
    // 断点续传依旧可用：中断后客户端会 HEAD 获取服务端 offset 再续传。
  });
}

export function UploadPanel() {
  const qc = useQueryClient();
  // state 初始化只执行一次，实例在组件生命周期内稳定（不调用 destroy 以兼容 StrictMode）
  const [uppy] = useState(createUppy);

  useEffect(() => {
    const refresh = () => qc.invalidateQueries({ queryKey: ["files"] });
    uppy.on("upload-success", refresh);
    uppy.on("complete", refresh);
    return () => {
      uppy.off("upload-success", refresh);
      uppy.off("complete", refresh);
    };
  }, [uppy, qc]);

  return (
    <div className="uploader">
      <Dashboard
        uppy={uppy}
        theme="dark"
        height={240}
        width="100%"
        proudlyDisplayPoweredByUppy={false}
        note="支持大文件断点续传"
        locale={{
          strings: {
            dropPasteFiles: "把文件拖到这里，或%{browseFiles}",
            browseFiles: "选择文件",
          },
        }}
      />
    </div>
  );
}
