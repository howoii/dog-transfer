import { Router } from "express";
import { buildBaseUrls } from "../../utils/local-ip.js";
import { getOrCreateServerId } from "../../services/settings.service.js";
import { APP_VERSION, getConfig, resolveActiveAddress } from "../context.js";

export const serverRouter: Router = Router();

serverRouter.get("/info", (_req, res) => {
  const config = getConfig();
  const { localhost, lan } = buildBaseUrls({
    port: config.server.port,
    https: config.https.enabled,
  });
  res.json({
    serverId: getOrCreateServerId(),
    version: APP_VERSION,
    addresses: [localhost, ...lan],
    activeAddress: resolveActiveAddress(localhost, lan),
  });
});
