import { Router } from "express";
import {
  getDeviceById,
  listActiveDevices,
  revokeDevice,
  type DeviceRow,
} from "../../services/device.service.js";
import { revokeSession } from "../../services/session.service.js";
import { disconnectDevice, emitMain } from "../../socket/emitter.js";
import { requireAuth } from "../middleware/auth.js";

export const devicesRouter: Router = Router();

devicesRouter.use(requireAuth);

function serialize(d: DeviceRow, currentId: string) {
  return {
    id: d.id,
    name: d.name,
    ip: d.ip_address,
    lastSeenAt: d.last_seen_at,
    createdAt: d.created_at,
    isCurrent: d.id === currentId,
  };
}

devicesRouter.get("/me", (req, res) => {
  const device = req.device!;
  res.json({
    device: serialize(device, device.id),
    role: req.appSession?.role ?? "device",
  });
});

devicesRouter.get("/", (req, res) => {
  const currentId = req.device!.id;
  res.json({
    items: listActiveDevices().map((d) => serialize(d, currentId)),
  });
});

// 移除设备（连带作废其会话）。幂等：对不存在/已移除的设备也返回成功。
devicesRouter.delete("/:id", (req, res) => {
  const target = getDeviceById(req.params.id);
  if (target && !target.revoked_at) {
    revokeDevice(target.id);
    revokeSession(target.session_id);
    disconnectDevice(target.id);
    emitMain("device:changed", { reason: "revoked", deviceId: target.id });
  }
  res.json({ ok: true });
});
