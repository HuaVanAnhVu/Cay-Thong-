export type ThemeId = 'classic' | 'frost' | 'candy' | 'aurora' | 'emerald' | 'lavender';

export interface HolidayTheme {
  id: ThemeId;
  name: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  auroraA: number;
  auroraB: number;
  fogColor: number;
  foliageBase: number;
  foliageTip: number;
  lightColors: number[];
  ornamentColors: number[];
  garlandColor: number;
  starColor: number;
  starEmissive: number;
  sparkleColors: number[];
  ambientColor: number;
  treeGlowColor: number;
  bloomStrength: number;
}

export const HOLIDAY_THEMES: Record<ThemeId, HolidayTheme> = {
  classic: {
    id: 'classic',
    name: 'Cổ Điển Vàng Đỏ',
    skyTop: 0x040915,
    skyMid: 0x0b1830,
    skyHorizon: 0x1a2744,
    auroraA: 0x1b7a5c,
    auroraB: 0xc98a2e,
    fogColor: 0x0a1426,
    foliageBase: 0x0d3b23,
    foliageTip: 0x246b42,
    lightColors: [0xffdf7a, 0xffb347, 0xfff5d6, 0xff4d5a, 0x56f09e],
    ornamentColors: [0xd92638, 0xf2bf49, 0xfff3dc, 0xb81d2c, 0x2a9d63, 0xe89348],
    garlandColor: 0xffd166,
    starColor: 0xffe484,
    starEmissive: 0xffb703,
    sparkleColors: [0xfff2b2, 0xffcf5c, 0xffffff, 0xff8a75],
    ambientColor: 0x5c77a8,
    treeGlowColor: 0xffba52,
    bloomStrength: 0.68,
  },
  frost: {
    id: 'frost',
    name: 'Tuyết Băng Giá',
    skyTop: 0x030b1a,
    skyMid: 0x0a2240,
    skyHorizon: 0x1a3f66,
    auroraA: 0x38bdf8,
    auroraB: 0x818cf8,
    fogColor: 0x091c34,
    foliageBase: 0x0e3847,
    foliageTip: 0x4b8ca3,
    lightColors: [0xe0f7ff, 0x7dd3fc, 0x93c5fd, 0xffffff, 0xc4b5fd],
    ornamentColors: [0xe2f1ff, 0x38bdf8, 0xcbd5e1, 0x6366f1, 0x94d8f8, 0xffffff],
    garlandColor: 0xc8ecff,
    starColor: 0xe6f7ff,
    starEmissive: 0x67e8f9,
    sparkleColors: [0xffffff, 0xbae6fd, 0x7dd3fc, 0xe0e7ff],
    ambientColor: 0x6fa8dc,
    treeGlowColor: 0x7dd3fc,
    bloomStrength: 0.72,
  },
  candy: {
    id: 'candy',
    name: 'Kẹo Ngọt Hồng Vàng',
    skyTop: 0x120718,
    skyMid: 0x251030,
    skyHorizon: 0x3f1d45,
    auroraA: 0xf472b6,
    auroraB: 0xfbbf24,
    fogColor: 0x1e0d28,
    foliageBase: 0x164234,
    foliageTip: 0x387860,
    lightColors: [0xffc4d6, 0xffe08a, 0xff7aa2, 0xfff5f8, 0xffa6c1],
    ornamentColors: [0xff6b9d, 0xf9c76b, 0xfff0f5, 0xe8487f, 0xffb3c6, 0xf4a261],
    garlandColor: 0xffc2d4,
    starColor: 0xffe5b4,
    starEmissive: 0xff8fab,
    sparkleColors: [0xffe3ec, 0xffb3c6, 0xffe599, 0xffffff],
    ambientColor: 0x9a6d9c,
    treeGlowColor: 0xff9ebb,
    bloomStrength: 0.7,
  },
  aurora: {
    id: 'aurora',
    name: 'Cực Quang Huyền Ảo',
    skyTop: 0x040717,
    skyMid: 0x0c1633,
    skyHorizon: 0x152c4a,
    auroraA: 0x2dd4bf,
    auroraB: 0xc084fc,
    fogColor: 0x091329,
    foliageBase: 0x0c3630,
    foliageTip: 0x22706b,
    lightColors: [0x5eead4, 0xc084fc, 0x38bdf8, 0xfef08a, 0xf472b6],
    ornamentColors: [0x2dd4bf, 0xa855f7, 0x38bdf8, 0xfde047, 0xe879f9, 0x99f6e4],
    garlandColor: 0x99f6e4,
    starColor: 0xecfeff,
    starEmissive: 0x5eead4,
    sparkleColors: [0x99f6e4, 0xd8b4fe, 0x7dd3fc, 0xfef9c3],
    ambientColor: 0x5c85b8,
    treeGlowColor: 0x5eead4,
    bloomStrength: 0.74,
  },
  emerald: {
    id: 'emerald',
    name: 'Ngọc Lục Bảo & Vàng Kim',
    skyTop: 0x03110d,
    skyMid: 0x07241c,
    skyHorizon: 0x103b2e,
    auroraA: 0x34d399,
    auroraB: 0xfacc15,
    fogColor: 0x061b16,
    foliageBase: 0x064028,
    foliageTip: 0x1fa368,
    lightColors: [0x6ee7b7, 0xfde047, 0xfffbeb, 0x34d399, 0xfbbf24],
    ornamentColors: [0x10b981, 0xfacc15, 0xfef9c3, 0x059669, 0xf59e0b, 0xa7f3d0],
    garlandColor: 0xfde047,
    starColor: 0xfef08a,
    starEmissive: 0xeab308,
    sparkleColors: [0xa7f3d0, 0xfef08a, 0xffffff, 0x34d399],
    ambientColor: 0x4e9a7c,
    treeGlowColor: 0x6ee7b7,
    bloomStrength: 0.72,
  },
  lavender: {
    id: 'lavender',
    name: 'Tím Mộng Mơ Lấp Lánh',
    skyTop: 0x0c061a,
    skyMid: 0x1d1038,
    skyHorizon: 0x341c58,
    auroraA: 0xe879f9,
    auroraB: 0x818cf8,
    fogColor: 0x170d2e,
    foliageBase: 0x1a264d,
    foliageTip: 0x4c4d96,
    lightColors: [0xf5d0fe, 0xc4b5fd, 0xf9a8d4, 0xffffff, 0x93c5fd],
    ornamentColors: [0xd946ef, 0xa78bfa, 0xfbcfe8, 0x818cf8, 0xfef3c7, 0xe879f9],
    garlandColor: 0xf0abfc,
    starColor: 0xfae8ff,
    starEmissive: 0xd946ef,
    sparkleColors: [0xf5d0fe, 0xddd6fe, 0xffffff, 0xf9a8d4],
    ambientColor: 0x8d72b8,
    treeGlowColor: 0xe879f9,
    bloomStrength: 0.74,
  },
};
