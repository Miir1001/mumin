import {
  Droplets, Eye, Flower2, Hand, Leaf, Palette, Scissors, Sparkles, Stethoscope, Store,
  type LucideIcon,
} from "lucide-react";

/**
 * Artwork for the launch categories. Categories themselves come from the API;
 * one the Super Admin adds later gets the neutral icon until it has artwork.
 */
const ART: Record<string, { icon: LucideIcon; photo: string }> = {
  nails: { icon: Hand, photo: "/images/nails-1.jpg" },
  makeup: { icon: Palette, photo: "/images/makeup-1.jpg" },
  brows: { icon: Eye, photo: "/images/brows-1.jpg" },
  barber: { icon: Scissors, photo: "/images/barber-1.jpg" },
  hair: { icon: Sparkles, photo: "/images/hair-3.jpg" },
  skincare: { icon: Droplets, photo: "/images/skincare-1.jpg" },
  massage: { icon: Leaf, photo: "/images/massage-1.jpg" },
  spa: { icon: Flower2, photo: "/images/spa-1.jpg" },
  clinic: { icon: Stethoscope, photo: "/images/clinic-1.jpg" },
};

export const categoryArt = (slug: string) => ART[slug] ?? { icon: Store, photo: "" };
