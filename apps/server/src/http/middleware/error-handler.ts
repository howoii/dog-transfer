import type { NextFunction, Request, Response } from "express";
import { getLogger } from "../../utils/logger.js";
import { AppError } from "../errors.js";

/** 404 兜底：未匹配到任何路由的请求。 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: "FILE_NOT_FOUND",
      message: "接口或资源不存在",
      requestId: getRequestId(req),
    },
  });
}

/** 统一错误处理：AppError 输出业务码，其余统一为 INTERNAL_ERROR。 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = getRequestId(req);

  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, requestId, ...err.details },
    });
    return;
  }

  getLogger().error({ err, requestId }, "unhandled error");
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "服务器内部错误",
      requestId,
    },
  });
}

function getRequestId(req: Request): string | undefined {
  const id = (req as Request & { id?: unknown }).id;
  return typeof id === "string" ? id : undefined;
}
