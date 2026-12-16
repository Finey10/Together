import Image from "next/image";

export function BrandLogo({
  size = 36,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border-[1.5px] border-[#786252] bg-[#FFFBF6] shadow-2xs dark:border-[#F4B37D]/60 ${className}`}
      style={{ width: size, height: size }}
    >
      <Image
        src="/logo.jpg"
        alt="TOGETHER logo"
        width={size}
        height={size}
        className="h-full w-full scale-125 object-cover object-center"
        priority
      />
    </span>
  );
}
