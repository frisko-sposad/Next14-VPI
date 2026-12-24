// types/hero.ts
export type HeroFeod = {
  center_lat: number;
  center_lng: number;
  feod_name: string;
};

export type HeroLocationItem = {
  hero_id: number;
  feod_id: number | null;
  feod: HeroFeod[] | HeroFeod | null;
};

export type Hero = {
  id: number;
  hero_name: string;
  houses?:
    | { house: string; color: string }
    | { house: string; color: string }[]
    | null;
  hero_location: HeroLocationItem | HeroLocationItem[] | null;
};
