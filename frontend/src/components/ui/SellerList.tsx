interface Seller {
  SaticiId: number;
  adi: string;
  Email?: string;
  SehirId: number;
  SehirAdi?: string;
  IlceId: number | null;
  IlceAdi?: string | null;
  MarkaId?: number | null;
  MarkaAdi?: string | null;
  MaxTeslimGun?: number | null;
}

interface SellerListProps {
  items: Seller[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  activeColor?: "blue" | "gray";
}

export function SellerList({ 
  items, 
  selectedId, 
  onSelect, 
  activeColor = "gray" 
}: SellerListProps) {
  if (!items || items.length === 0) return null;

  const ringClass = activeColor === "blue" ? "ring-2 ring-blue-800" : "ring-2 ring-gray-900";
  const bgClass = activeColor === "blue" ? "bg-blue-800 text-white" : "bg-gray-900 text-white";

  return (
    <div className="grid gap-3">
      {items.map((s) => {
        const active = selectedId === s.SaticiId;
        return (
          <button
            key={s.SaticiId}
            type="button"
            onClick={() => onSelect(s.SaticiId)}
            className={`flex items-center justify-between border rounded-xl px-4 py-3 text-left hover:bg-white transition ${
              active ? `${ringClass} bg-white shadow` : "bg-white"
            }`}
            title={s.Email || ""}
          >
            <div>
              <div className="font-semibold text-gray-900">{s.adi}</div>
              <div className="text-xs text-gray-600 mt-0.5">
                {s.MarkaAdi ? `${s.MarkaAdi} • ` : ""}
                {s.SehirAdi || "-"}
                {s.IlceId ? ` / ${s.IlceAdi}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 hidden md:inline">
                {s.MaxTeslimGun == null ? "Teslim: —" : `${s.MaxTeslimGun} gün`}
              </span>
              <span
                className={`text-sm px-3 py-1 rounded-full font-medium ${
                  active ? bgClass : "border text-gray-600 bg-gray-50"
                }`}
              >
                {active ? "Seçili" : "Seç"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
