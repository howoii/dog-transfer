import { Router } from "express";
import { z } from "zod";
import { transaction } from "../../db/index.js";
import { createDevice } from "../../services/device.service.js";
import {
  createPairCode,
  markPairCodeUsed,
  verifyPairCode,
} from "../../services/pair.service.js";
import { createSession } from "../../services/session.service.js";
import { emitMain } from "../../socket/emitter.js";
import { guessDeviceName } from "../../utils/device-name.js";
import { buildBaseUrls } from "../../utils/local-ip.js";
import { qrDataUrl } from "../../utils/qrcode.js";
import {
  getDeviceBySessionId,
  type DeviceRow,
} from "../../services/device.service.js";
import {
  getSessionByToken,
  isSessionValid,
} from "../../services/session.service.js";
import { getConfig, resolveActiveAddress } from "../context.js";
import { SESSION_COOKIE, setSessionCookie } from "../cookies.js";
import { AppError } from "../errors.js";
import { hasHostAccess } from "../middleware/auth.js";
import { getRequestIp, isLoopbackAddress } from "../net.js";
import { parseBody } from "../validate.js";

export const pairRouter: Router = Router();

// 生成配对二维码：仅本机回环或已授权会话可调用
pairRouter.post("/pair-codes", async (req, res) => {
  if (!hasHostAccess(req)) {
    throw new AppError("FORBIDDEN", "只有电脑本机可以生成配对二维码");
  }
  const config = getConfig();
  const { localhost, lan } = buildBaseUrls({
    port: config.server.port,
    https: config.https.enabled,
  });
  const base = resolveActiveAddress(localhost, lan);
  const { pairCodeId, code, expiresAt } = createPairCode(
    config.pairing.pairCodeTtlSeconds,
  );
  const url = `${base}/pair?code=${encodeURIComponent(code)}`;
  const qr = await qrDataUrl(url);
  res.json({ pairCodeId, url, expiresAt, qrDataUrl: qr });
});

const pairBody = z.object({
  code: z.string().min(1),
  deviceName: z.string().trim().max(80).optional(),
});

// 手机扫码后用配对码换取会话
pairRouter.post("/pair", (req, res) => {
  const { code, deviceName } = parseBody(pairBody, req.body);
  const config = getConfig();
  const pairCode = verifyPairCode(code);

  const result = transaction(() => {
    const session = createSession("device", config.session.ttlSeconds);
    const device = createDevice({
      sessionId: session.id,
      name: deviceName || guessDeviceName(req.headers["user-agent"]),
      userAgent: req.headers["user-agent"] ?? null,
      ip: getRequestIp(req) || null,
    });
    markPairCodeUsed(pairCode.id, device.id);
    return { session, device };
  });

  setSessionCookie(res, result.session.token, {
    secure: config.https.enabled,
    maxAgeSeconds: config.session.ttlSeconds,
  });

  emitMain("device:changed", { reason: "paired", deviceId: result.device.id });
  res.json({
    ok: true,
    device: { id: result.device.id, name: result.device.name },
  });
});

// 本机会话自举：电脑本机浏览器无需扫码即可获得会话（仅回环可调用）
pairRouter.post("/host-session", (req, res) => {
  if (!isLoopbackAddress(getRequestIp(req))) {
    throw new AppError("FORBIDDEN", "仅本机可建立主机会话");
  }
  const config = getConfig();

  // 已有有效会话则直接复用
  const existingToken = (req.cookies as Record<string, unknown> | undefined)?.[
    SESSION_COOKIE
  ];
  if (typeof existingToken === "string") {
    const session = getSessionByToken(existingToken);
    if (session && isSessionValid(session)) {
      const device = getDeviceBySessionId(session.id);
      if (device && !device.revoked_at) {
        res.json({ ok: true, device: { id: device.id, name: device.name } });
        return;
      }
    }
  }

  const created = transaction(() => {
    const session = createSession("host", config.session.ttlSeconds);
    const device: DeviceRow = createDevice({
      sessionId: session.id,
      name: "本机",
      userAgent: req.headers["user-agent"] ?? null,
      ip: getRequestIp(req) || null,
    });
    return { session, device };
  });

  setSessionCookie(res, created.session.token, {
    secure: config.https.enabled,
    maxAgeSeconds: config.session.ttlSeconds,
  });

  res.json({
    ok: true,
    device: { id: created.device.id, name: created.device.name },
  });
});
