/** 与 `HealthResponse` 同形；共享类型改动时这里要同步。 */
export const healthResponseSchema = {
  type: "object",
  description: "健康检查响应体",
  properties: {
    status: { type: "string", enum: ["ok"], description: "服务状态，正常时固定为 ok" },
    service: { type: "string", enum: ["backend"], description: "服务名" },
  },
  required: ["status", "service"],
}
