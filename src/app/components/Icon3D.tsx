import { cn } from "./ui/utils";

const tones: Record<string, string> = {
  blue: "from-sky-100 to-blue-200",
  orange: "from-orange-100 to-amber-200",
  green: "from-emerald-100 to-green-200",
  purple: "from-violet-100 to-purple-200",
  red: "from-rose-100 to-red-200",
  teal: "from-cyan-100 to-teal-200",
  slate: "from-slate-100 to-slate-200",
};

export function Icon3D({
  src,
  alt,
  tone = "blue",
  size = "md",
  className,
}: {
  src: string;
  alt: string;
  tone?: keyof typeof tones;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const box =
    size === "sm" ? "size-10" : size === "lg" ? "size-16" : "size-12";
  const img = size === "sm" ? "size-7" : size === "lg" ? "size-12" : "size-9";

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br shadow-[0_6px_14px_rgba(15,23,42,0.1),inset_0_1px_0_rgba(255,255,255,0.75)]",
        tones[tone] ?? tones.blue,
        box,
        className,
      )}
    >
      <img
        src={src}
        alt={alt}
        className={cn(
          img,
          "object-contain mix-blend-multiply drop-shadow-[0_4px_8px_rgba(0,0,0,0.16)]",
        )}
        draggable={false}
      />
    </div>
  );
}
