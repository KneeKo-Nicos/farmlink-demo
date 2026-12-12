export const KG = 1000;
export const OPEN_AT = Date.parse('2026-12-03T17:30:00+08:00');
export const CUTOFF = Date.parse('2026-12-03T18:00:00+08:00');
export const QC_AT = Date.parse('2026-12-05T08:45:00+08:00');
export const HANDOVER_AT = Date.parse('2026-12-05T09:15:00+08:00');
export const HUB_FEE = 3000;
export const HOME_FEE = 7500;
export const PORTIONS = [100, 250, 500, 1000] as const;
export const PHOTOS = '/produce/';

export const FARMERS = {
  F01: { name: 'San Ildefonso Demo Grower', municipality: 'San Ildefonso', province: 'Bulacan' },
  F02: { name: 'Tanay Demo Grower', municipality: 'Tanay', province: 'Rizal' },
  F03: { name: 'Los Baños Demo Grower', municipality: 'Los Baños', province: 'Laguna' },
  F04: { name: 'La Trinidad Demo Grower', municipality: 'La Trinidad', province: 'Benguet' },
};

export type FarmerId = keyof typeof FARMERS;
export type Grade = 'A' | 'B';
export type Ripeness = 'Green' | 'Just-Ripe' | 'Ready-to-Cook' | 'Firm and crisp';
export type Crop = {
  name: string;
  english: string;
  icon: string;
  img: string;
  category: 'Leafy greens' | 'Vegetables';
  shelfHours: number;
  lane: 'Chilled' | 'Ventilated';
  superPrice: number;
  marketPrice: number;
  superPack: number;
  marketPack: number;
};

export const CROPS = {
  kalabasa: { name: 'Kalabasa', english: 'Squash', icon: '🎃', img: 'squash', category: 'Vegetables', shelfHours: 168, lane: 'Ventilated', superPrice: 11000, marketPrice: 7500, superPack: 250, marketPack: 100 },
  sitaw: { name: 'Sitaw', english: 'Yardlong beans', icon: '🫛', img: 'beans', category: 'Vegetables', shelfHours: 72, lane: 'Ventilated', superPrice: 11200, marketPrice: 8000, superPack: 250, marketPack: 50 },
  talong: { name: 'Talong', english: 'Eggplant', icon: '🍆', img: '', category: 'Vegetables', shelfHours: 96, lane: 'Ventilated', superPrice: 12800, marketPrice: 9000, superPack: 250, marketPack: 100 },
  okra: { name: 'Okra', english: 'Lady fingers', icon: '🌿', img: '', category: 'Vegetables', shelfHours: 72, lane: 'Ventilated', superPrice: 12500, marketPrice: 9000, superPack: 100, marketPack: 100 },
  labanos: { name: 'Labanos', english: 'Daikon radish', icon: '🌱', img: '', category: 'Vegetables', shelfHours: 96, lane: 'Chilled', superPrice: 10500, marketPrice: 6500, superPack: 250, marketPack: 100 },
  kamatis: { name: 'Kamatis', english: 'Tomato', icon: '🍅', img: '', category: 'Vegetables', shelfHours: 96, lane: 'Ventilated', superPrice: 14400, marketPrice: 10000, superPack: 250, marketPack: 100 },
  ampalaya: { name: 'Ampalaya', english: 'Bitter gourd', icon: '🥒', img: '', category: 'Vegetables', shelfHours: 96, lane: 'Ventilated', superPrice: 14500, marketPrice: 10500, superPack: 250, marketPack: 100 },
  kangkong: { name: 'Kangkong', english: 'Water spinach', icon: '🌿', img: 'greens', category: 'Leafy greens', shelfHours: 48, lane: 'Chilled', superPrice: 9700, marketPrice: 6500, superPack: 250, marketPack: 100 },
  repolyo: { name: 'Repolyo', english: 'Cabbage', icon: '🥬', img: '', category: 'Leafy greens', shelfHours: 120, lane: 'Chilled', superPrice: 12000, marketPrice: 9000, superPack: 500, marketPack: 100 },
  lettuce: { name: 'Lettuce', english: 'Leaf lettuce', icon: '🥬', img: 'greens', category: 'Leafy greens', shelfHours: 48, lane: 'Chilled', superPrice: 16500, marketPrice: 12000, superPack: 250, marketPack: 100 },
  carrots: { name: 'Karot', english: 'Carrot', icon: '🥕', img: '', category: 'Vegetables', shelfHours: 144, lane: 'Chilled', superPrice: 12500, marketPrice: 8500, superPack: 250, marketPack: 100 },
} satisfies Record<string, Crop>;

export type CropId = keyof typeof CROPS;
export type Component = { crop: CropId; grams: number; cut?: boolean };
export type Bundle = {
  name: string;
  img: string;
  price: number;
  description: string;
  separately: string;
  ingredients: readonly Component[];
};

export const BUNDLES = {
  sinigang: { name: 'Sinigang', img: 'sinigang', price: 17900, description: 'The vegetable essentials for a comforting sour broth.', separately: 'Pork, fish or tofu, tamarind or sinigang mix, and seasoning.', ingredients: [{ crop: 'labanos', grams: 150, cut: true }, { crop: 'kangkong', grams: 200 }, { crop: 'talong', grams: 150 }, { crop: 'kamatis', grams: 150 }, { crop: 'sitaw', grams: 150 }] },
  pinakbet: { name: 'Pinakbet', img: 'pinakbet', price: 19900, description: 'Six vegetables portioned for a classic Filipino favorite.', separately: 'Bagoong, pork or shrimp, oil, and pantry seasonings.', ingredients: [{ crop: 'kalabasa', grams: 250, cut: true }, { crop: 'sitaw', grams: 150 }, { crop: 'talong', grams: 150 }, { crop: 'okra', grams: 100 }, { crop: 'ampalaya', grams: 100 }, { crop: 'kamatis', grams: 100 }] },
  chopsuey: { name: 'Chopsuey', img: 'chopsuey', price: 21900, description: 'A crisp, colorful vegetable mix for the wok.', separately: 'Chicken, shrimp or tofu, oyster sauce, oil, and seasoning.', ingredients: [{ crop: 'repolyo', grams: 300 }, { crop: 'carrots', grams: 200 }, { crop: 'sitaw', grams: 150 }, { crop: 'okra', grams: 100 }] },
  ginataan: { name: 'Ginataang Kalabasa', img: 'squash', price: 18900, description: 'Squash and young beans for a coconut-milk stew.', separately: 'Coconut milk, shrimp or tofu, oil, and seasoning.', ingredients: [{ crop: 'kalabasa', grams: 200, cut: true }, { crop: 'sitaw', grams: 150 }] },
} satisfies Record<string, Bundle>;

export type BundleId = keyof typeof BUNDLES;
export const HUBS = {
  H01: { name: 'UP Campus HOA Clubhouse', location: 'UP Campus, Quezon City', slots: ['09:00–10:00', '10:00–11:00'] as const, capacity: 25 },
  H02: { name: "Teacher’s Village Partner Café", location: 'Teacher’s Village / New Era, Quezon City', slots: ['10:00–11:00', '11:00–12:00'] as const, capacity: 25 },
};
export type HubId = keyof typeof HUBS;
export const HOME_SLOTS = ['09:00–10:30', '10:30–12:00'] as const;
export const AREAS = { 'UP Campus': 2.1, 'Teacher’s Village': 2.8, 'New Era': 4.5, 'Outside pilot area': 6.2 };
export type Area = keyof typeof AREAS;

export type Batch = {
  id: string;
  farmer: FarmerId;
  crop: CropId;
  harvestAt: number;
  grossG: number;
  sellableG: number;
  farmgate: number;
  retail: number;
  grade: Grade;
  ripeness: Ripeness;
  qc: 'pending' | 'approved' | 'held';
};

function lot(id: string, farmer: FarmerId, crop: CropId, time: string, grossG: number, sellableG: number, farmgate: number, retail: number, ripeness: Ripeness = 'Firm and crisp', grade: Grade = 'A'): Batch {
  return { id, farmer, crop, harvestAt: Date.parse(`2026-12-04T${time}:00+08:00`), grossG, sellableG, farmgate: farmgate * 100, retail: retail * 100, grade, ripeness, qc: 'pending' };
}

export const SEED_BATCHES: Batch[] = [
  lot('B01', 'F01', 'kalabasa', '05:30', 9000, 7500, 68, 90, 'Ready-to-Cook'),
  lot('B02', 'F01', 'sitaw', '06:10', 4600, 4500, 68, 96),
  lot('B03', 'F02', 'talong', '05:45', 5000, 5000, 78, 110, 'Just-Ripe'),
  lot('B04', 'F02', 'okra', '05:45', 3600, 3600, 77, 105),
  lot('B05', 'F02', 'labanos', '06:00', 3600, 3000, 58, 80),
  lot('B06', 'F03', 'kamatis', '06:30', 6000, 6000, 82, 120, 'Just-Ripe'),
  lot('B07', 'F03', 'ampalaya', '06:30', 3000, 3000, 88, 125, 'Green'),
  lot('B08', 'F03', 'kangkong', '06:45', 4000, 4000, 56, 80),
  lot('B09', 'F04', 'repolyo', '06:00', 8000, 8000, 74, 100),
  lot('B10', 'F04', 'lettuce', '06:00', 18000, 18000, 85, 140),
  lot('B11', 'F04', 'carrots', '06:25', 5000, 5000, 78, 105),
  lot('B12', 'F02', 'okra', '06:15', 1200, 1200, 65, 85, 'Firm and crisp', 'B'),
  lot('B10-X', 'F04', 'lettuce', '07:20', 2000, 2000, 85, 140),
];
