import type { Category } from "@/types";

/** Initial categories from the PRD §7. Users can pick more than one. */
export const categories: Category[] = [
  {
    id: "cat-ai",
    name: "AI & Technology",
    slug: "ai-technology",
    icon: "Cpu",
    description: "Products, research, tools and open-source work.",
  },
  {
    id: "cat-fashion",
    name: "Fashion & Beauty",
    slug: "fashion-beauty",
    icon: "Shirt",
    description: "Collections, labels, styling and beauty craft.",
  },
  {
    id: "cat-music",
    name: "Music & Entertainment",
    slug: "music-entertainment",
    icon: "Music",
    description: "Albums, tours, performances and production.",
  },
  {
    id: "cat-sports",
    name: "Sports & Fitness",
    slug: "sports-fitness",
    icon: "Trophy",
    description: "Athletes, training, competitions and coaching.",
  },
  {
    id: "cat-film",
    name: "Film & Media",
    slug: "film-media",
    icon: "Clapperboard",
    description: "Films, documentaries, podcasts and photography.",
  },
  {
    id: "cat-art",
    name: "Art & Design",
    slug: "art-design",
    icon: "Palette",
    description: "Illustration, product design, installations.",
  },
  {
    id: "cat-gaming",
    name: "Gaming & Esports",
    slug: "gaming-esports",
    icon: "Gamepad2",
    description: "Indie games, teams, streaming setups.",
  },
  {
    id: "cat-food",
    name: "Food & Lifestyle",
    slug: "food-lifestyle",
    icon: "UtensilsCrossed",
    description: "Kitchens, food brands, travel and living.",
  },
  {
    id: "cat-writing",
    name: "Writing & Publishing",
    slug: "writing-publishing",
    icon: "BookOpen",
    description: "Books, zines, journalism and newsletters.",
  },
  {
    id: "cat-education",
    name: "Education & Research",
    slug: "education-research",
    icon: "GraduationCap",
    description: "Study, courses, research and fellowships.",
  },
  {
    id: "cat-business",
    name: "Entrepreneurship",
    slug: "entrepreneurship",
    icon: "Store",
    description: "Small businesses, startups and side projects.",
  },
  {
    id: "cat-community",
    name: "Community Projects",
    slug: "community-projects",
    icon: "HeartHandshake",
    description: "Local initiatives, spaces and collective goals.",
  },
];

export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);
