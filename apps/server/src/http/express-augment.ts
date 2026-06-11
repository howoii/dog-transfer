import type { DeviceRow } from "../services/device.service.js";
import type { SessionRow } from "../services/session.service.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      appSession?: SessionRow;
      device?: DeviceRow;
    }
  }
}

export {};
