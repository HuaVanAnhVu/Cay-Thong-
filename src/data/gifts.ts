export interface GiftWishData {
  id: number;
  emoji: string;
  title: string;
  wish: string;
  tag: string;
}

const SHARED_MESSAGE =
  'Chào em, cô giáo Thu Trang em có muốn quay lại với anh không, anh thật sự rất nhớ em sắp chịu hết nổi gòi 🥺💖🎄✨';

const GIFT_EMOJIS = ['🎁', '💝', '🧸', '💌', '🌹', '🎄', '🎀', '✨', '🧣', '💖'];

export const GIFT_WISHES: GiftWishData[] = Array.from({ length: 10 }, (_, idx) => ({
  id: idx + 1,
  emoji: GIFT_EMOJIS[idx % GIFT_EMOJIS.length],
  title: 'Gửi Cô Giáo Thu Trang 💖',
  tag: `Hộp quà #${idx + 1}`,
  wish: SHARED_MESSAGE,
}));
