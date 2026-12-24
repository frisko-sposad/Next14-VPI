export type HeroFeod = {
  feod_name: string;
  center_lat?: number;
  center_lng?: number;
};

export type HeroLocationItem = {
  hero_id?: number;
  feod_id?: number | null;
  arrived_at?: string;
  feod: HeroFeod | HeroFeod[] | null;
};

export type HeroHouse = {
  house: string;
  color?: string;
};

export type Hero = {
  id: number;
  hero_name: string;
  attack_bonus?: number;
  health_bonus?: number;
  morality_bonus?: number;
  attack_horseman?: number;
  attack_swordsman?: number;
  attack_spearman?: number;
  defense_horseman?: number;
  defense_sword?: number;
  defense_spear?: number;
  house_id?: string;
  houses?: HeroHouse | HeroHouse[] | null;
  hero_location?: HeroLocationItem | HeroLocationItem[] | null;
};

export type FeodLocation = {
  feod_name: string;
  center_lat?: number;
  center_lng?: number;
};
