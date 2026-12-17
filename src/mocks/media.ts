export const unsplash = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;
export const avatar = (n: number) => `https://i.pravatar.cc/240?img=${n}`;
