import dhuniye from "@/assets/categories/dhuniye.webp";
import kulhivaru from "@/assets/categories/kulhivaru.webp";
import life from "@/assets/categories/life.webp";
import siyaasee from "@/assets/categories/siyaasee.webp";
import viyafaari from "@/assets/categories/viyafaari.webp";

const IMAGES: Record<string, string> = {
  siyaasee: siyaasee.src,
  viyafaari: viyafaari.src,
  kulhivaru: kulhivaru.src,
  dhuniye: dhuniye.src,
  life: life.src,
};

export function getCategoryImage(slug: string): string | undefined {
  return IMAGES[slug];
}
