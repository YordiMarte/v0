import Image from "next/image";
import background from "@/image/auth-bg.webp";

export function AuthBackground() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden bg-[#0b0a10]">
      <Image
        src={background}
        alt=""
        fill
        priority
        quality={60}
        placeholder="blur"
        sizes="100vw"
        className="object-cover"
      />
      {/* Darkens the image so white text stays readable over the light areas. */}
      <div className="absolute inset-0 bg-black/35" />
      <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_45%,transparent,rgb(0_0_0/0.45))]" />
    </div>
  );
}