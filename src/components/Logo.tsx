import logoMask from "@/assets/hulhangu-logo-mask-web.png";
import logoBaseMask from "@/assets/hulhangu-logo-base-web.png";

// The Hulhangu logo, drawn in the logo colour through the logo's shape. "base" is the
// lettering alone, without the marks above it (the top bar); "full" is the whole logo.
const SHAPES = {
  full: { src: logoMask.src, ratio: "420/197" },
  base: { src: logoBaseMask.src, ratio: "641/207" },
};

export default function Logo({ className = "h-10", variant = "full" }: { className?: string; variant?: keyof typeof SHAPES }) {
  const shape = SHAPES[variant];
  return (
    <span
      className={`block ${className}`}
      style={{
        aspectRatio: shape.ratio,
        backgroundColor: "var(--logo)",
        maskImage: `url(${shape.src})`,
        maskRepeat: "no-repeat",
        maskPosition: "center",
        maskSize: "contain",
        WebkitMaskImage: `url(${shape.src})`,
        WebkitMaskRepeat: "no-repeat",
        WebkitMaskPosition: "center",
        WebkitMaskSize: "contain",
      }}
    >
      {/* The light that glides across the logo (styled in globals.css). */}
      <span className="logo-glint" aria-hidden="true" />
    </span>
  );
}
