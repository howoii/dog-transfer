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
    retryDelays: [0, 1000, 3000, 5000],
    // 6MB 分片，兼顾大文件吞吐与断点续传粒度
    chunkSize: 6 * 1024 * 1024,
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
    <section className="card">
      <div className="card-title">上传文件</div>
      <Dashboard
        uppy={uppy}
        height={300}
        width="100%"
        proudlyDisplayPoweredByUppy={false}
        note="拖拽或选择文件上传，支持断点续传"
        locale={{
          strings: {
            dropPasteFiles: "把文件拖到这里，或%{browseFiles}",
            browseFiles: "选择文件",
          },
        }}
      />
    </section>
  );
}
