export interface Model {
  ModelId: number;
  ModelAdi: string;
  ModelTuru?: string;
  GorselUrl?: string;
}

export interface Marka {
  MarkaId: number;
  MarkaAdi: string;
}

export interface Sehir {
  SehirId: number;
  SehirAdi: string;
}

export interface Ilce {
  IlceId: number;
  IlceAdi: string;
  SehirId: number;
}

export interface Seller {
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

export type SellerBuckets = {
  exact: Seller[];
  sameBrandCity: Seller[];
  sameAreaOtherBrands: Seller[];
  cityOnly: Seller[];
};

export interface CompareRow {
  MarkaId: number;
  MarkaAdi: string;
  birimFiyat: number;
  toplamFiyat: number;
  teslimGun: number | null;
  bestSellerId?: number | null;
  bestSellerAdi?: string | null;
  bestSellerMaxGun?: number | null;
  sellers?: {
    saticiId: number;
    saticiAdi: string;
    birimFiyat: number;
    toplamFiyat: number;
    maxTeslimGun: number | null;
  }[];
}

export interface PVCColor {
  name: string;
  value: string;
}

export const PVC_COLORS: PVCColor[] = [
  { name: "Beyaz", value: "#F6F7F7" },
  { name: "Antrasit Gri", value: "#4B4F54" },
  { name: "Altın Meşe", value: "#A7743A" },
  { name: "Koyu Meşe", value: "#5E3A1C" },
  { name: "Maun", value: "#4A2C2A" },
  { name: "Ceviz", value: "#6B4A2B" },
];
