export const normalizeBrandKey = (s: string) =>
  s.trim().replace(/\s+/g, " ").toLocaleUpperCase("tr-TR");

export function uniqueBrands<T extends { MarkaAdi: string }>(arr: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of arr) {
    const key = normalizeBrandKey(item.MarkaAdi);
    if (!map.has(key)) map.set(key, item);
  }
  return [...map.values()].sort((a, b) => a.MarkaAdi.localeCompare(b.MarkaAdi, "tr"));
}

export function getColorName(hex: string, colors: { name: string; value: string }[]): string {
  return colors.find((r) => r.value.toLowerCase() === hex.toLowerCase())?.name ?? "Beyaz (RAL 9016)";
}

export function getGlassTint(camTipi: string): string {
  const t = (camTipi || "").toLocaleLowerCase("tr-TR");
  if (t.includes("yok")) return "#a8d5ff";
  if (t.includes("çift") || t.includes("cift")) return "#bfe7ff";
  if (t.includes("sinerji")) return "#a1d2ff";
  if (t.includes("konfor")) return "#9ed0f8";
  if (t.includes("üç") || t.includes("uc")) return "#cbeaff";
  return "#bfe7ff";
}

export function isProductDoor(model: { ModelTuru?: string; ModelAdi?: string } | null): boolean {
  if (!model) return false;
  const raw = `${model?.ModelTuru ?? ""} ${model?.ModelAdi ?? ""}`.toLocaleLowerCase("tr-TR");
  if (raw.includes("kapı") || raw.includes("kapi") || raw.includes("door")) return true;
  if (raw.includes("pencere") || raw.includes("window")) return false;
  return false;
}
