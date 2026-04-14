export const CLOTH_COLORS = ['#B5C9C3', '#D4A5A5', '#A5B4D4', '#C7B5D4', '#D4CCA5', '#A5D4B5', '#D4B5A5', '#B5A5D4', '#C9C3B5', '#A5C9D4', '#F4D4A5', '#A5F4D4'];

export const PART_KEYS = ['top', 'outer', 'bottom', 'shoes', 'hat', 'bag', 'accessory', 'socks', 'dress'];

export const makeCloth = (i) => ({
    id: `cl${i}`,
    name: ['화이트 린넨 셔츠', '베이지 와이드 팬츠', '블랙 재킷', '네이비 트렌치코트', '화이트 스니커즈', '미니 크로스백', '비니', '청바지', '플리츠 스커트', '원피스'][i % 10],
    color: CLOTH_COLORS[i % CLOTH_COLORS.length],
    part: PART_KEYS[i % PART_KEYS.length],
    season: ['spring', 'summer', 'fall', 'winter', 'all4'][i % 5],
    wornCount: Math.floor(Math.random() * 30),
    lastWorn: Date.now() - Math.random() * 30 * 24 * 3600 * 1000,
    favorite: Math.random() > 0.6,
    emoji: ['👕', '🧥', '👖', '👟', '🧢', '👜', '💍', '🧦', '👗'][i % 9],
});

export const ALL_CLOTHES = [];
