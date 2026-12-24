export type HeroFeod = {
  feod_name: string;
  center_lat?: number;
  center_lng?: number;
};

export type HeroLocationItem = {
  hero_id: number;
  feod_id: number | null;
  feod: HeroFeod[] | HeroFeod | null;
};

export type House = { house: string };

export type Hero = {
  id: number;
  hero_name: string;
  house_id: number | null;
  houses: House | House[] | null;
  hero_location: HeroLocationItem | HeroLocationItem[] | null;
};

export type Feod = { id: number; feod_name: string };
