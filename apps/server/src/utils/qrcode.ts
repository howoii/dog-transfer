import QRCode from "qrcode";

/** 生成二维码的 data URL（用于前端直接 <img src>）。 */
export async function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    margin: 1,
    width: 256,
    errorCorrectionLevel: "M",
  });
}
