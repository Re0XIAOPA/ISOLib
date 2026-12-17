/** 工具架构展示名与排序：x64 在前，ARM64 在后 */
export function toolArchLabel(arch: string): string {
  const lower = arch.toLowerCase();
  if (lower === "x64" || lower === "amd64") return "x64";
  if (lower === "arm64" || lower === "aarch64") return "ARM64";
  return arch;
}

export function sortToolArchs(values: string[]): string[] {
  const rank = (value: string) => {
    const label = toolArchLabel(value).toLowerCase();
    if (label === "x64") return 0;
    if (label === "arm64") return 1;
    return 2;
  };
  return values.slice().sort((a, b) => rank(a) - rank(b));
}