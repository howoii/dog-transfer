type IconProps = { className?: string };

const S = 18;

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path
        d="M12 11.5 8.5 15 12 18.5M20 13.5 23.5 17 20 20.5M9 15h11M12 17h11"
        stroke="#06231f"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ---- file type ---- */

export type FileKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "archive"
  | "doc"
  | "file";

export function fileKind(name: string, mime: string | null): FileKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const m = mime ?? "";
  if (m.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "heic", "avif"].includes(ext))
    return "image";
  if (m.startsWith("video/") || ["mp4", "mov", "avi", "mkv", "webm", "m4v"].includes(ext))
    return "video";
  if (m.startsWith("audio/") || ["mp3", "wav", "flac", "aac", "ogg", "m4a"].includes(ext))
    return "audio";
  if (m === "application/pdf" || ext === "pdf") return "pdf";
  if (["zip", "rar", "7z", "tar", "gz", "bz2"].includes(ext)) return "archive";
  if (["doc", "docx", "txt", "md", "rtf", "ppt", "pptx", "xls", "xlsx", "csv"].includes(ext))
    return "doc";
  return "file";
}

const PATHS: Record<FileKind, string> = {
  image:
    "M3 5.5A1.5 1.5 0 0 1 4.5 4h11A1.5 1.5 0 0 1 17 5.5v9A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5v-9Zm2.5 7 2-2.2 1.8 2 2.7-3.3L15 14.5H5l.5-2ZM7 8.2a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Z",
  video: "M3.5 5.5A1.5 1.5 0 0 1 5 4h7a1.5 1.5 0 0 1 1.5 1.5V8l3-1.7v7.4L13.5 12v2.5A1.5 1.5 0 0 1 12 16H5a1.5 1.5 0 0 1-1.5-1.5v-9Z",
  audio:
    "M13.5 4.2v7.1a2.6 2.6 0 1 1-1.5-2.36V6.1l-5 1.1v5.3a2.6 2.6 0 1 1-1.5-2.36V5.3l8-1.8Z",
  pdf: "M5 3.5h6L15 7v8.5A1.5 1.5 0 0 1 13.5 17h-8A1.5 1.5 0 0 1 4 15.5v-10A2 2 0 0 1 5 3.5Zm5.5 0V7H15M6.6 13.5h.9m4.9 0h.9M6.6 10.8h6.8",
  archive:
    "M5 3.5h10A1.5 1.5 0 0 1 16.5 5v10A1.5 1.5 0 0 1 15 16.5H5A1.5 1.5 0 0 1 3.5 15V5A1.5 1.5 0 0 1 5 3.5Zm5 .5v2m0 2v2m0 2v2.5",
  doc: "M5.5 3.5h5L15 7.7v7.3A1.5 1.5 0 0 1 13.5 16.5h-8A1.5 1.5 0 0 1 4 15V5a1.5 1.5 0 0 1 1.5-1.5Zm5 0V8H15M6.8 10.5h6.4M6.8 13h6.4",
  file: "M5.5 3.5h5L15 7.7V15a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 4 15V5a1.5 1.5 0 0 1 1.5-1.5Zm5 0V8H15",
};

export function FileIcon({ kind }: { kind: FileKind }) {
  return (
    <span className={`file-icon kind-${kind}`}>
      <svg width={S} height={S} viewBox="0 0 20 20" fill="none">
        <path
          d={PATHS[kind]}
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/* ---- device ---- */

export function DeviceIcon({ kind }: { kind: "phone" | "desktop" }) {
  return (
    <span className="device-icon">
      {kind === "desktop" ? (
        <svg width={S} height={S} viewBox="0 0 20 20" fill="none">
          <rect x="3" y="4" width="14" height="9" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
          <path d="M7.5 16.5h5M10 13.5v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      ) : (
        <svg width={S} height={S} viewBox="0 0 20 20" fill="none">
          <rect x="6" y="3" width="8" height="14" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
          <path d="M9 14.5h2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
    </span>
  );
}

/* ---- small inline glyphs ---- */

export function UploadGlyph({ className }: IconProps) {
  return (
    <svg className={className} width="28" height="28" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 16V5m0 0L7.5 9.5M12 5l4.5 4.5M5 17.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`chevron ${open ? "open" : ""}`}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
    >
      <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
