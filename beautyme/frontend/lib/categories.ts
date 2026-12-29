import {
  Droplets, Eye, Flower2, Hand, Leaf, Palette, Scissors, Sparkles, Stethoscope,
  type LucideIcon,
} from "lucide-react";
import type { CategoryId } from "@/types/business";

/** Homepage order. `icon` is also the fallback when a photo is unavailable. */
export const CATEGORIES: { id: CategoryId; icon: LucideIcon; photo: string }[] = [
  { id: "nails", icon: Hand, photo: "nails-1" },
  { id: "makeup", icon: Palette, photo: "makeup-1" },
  { id: "brows", icon: Eye, photo: "brows-1" },
  { id: "barber", icon: Scissors, photo: "barber-1" },
  { id: "hair", icon: Sparkles, photo: "hair-3" },
  { id: "skincare", icon: Droplets, photo: "skincare-1" },
  { id: "massage", icon: Leaf, photo: "massage-1" },
  { id: "spa", icon: Flower2, photo: "spa-1" },
  { id: "clinic", icon: Stethoscope, photo: "clinic-1" },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
