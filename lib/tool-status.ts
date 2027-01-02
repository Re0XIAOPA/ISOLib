import type { ToolStatus } from "./types";

/** 不再提供站内下载的工具状态：已停止维护，或官方源站（GitHub 仓库）已下线 */
export function isToolRetired(status: ToolStatus): boolean {
  return status === "discontinued" || status === "source-gone";
}
