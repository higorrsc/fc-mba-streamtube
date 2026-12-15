import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-[var(--spacing-2)]", className)}>
      <Image
        src="/icons/streamtube-logo.svg"
        alt="StreamTube"
        width={40}
        height={40}
        className="shrink-0"
        priority
      />
      <span className="text-heading-h1 text-foreground whitespace-nowrap">
        StreamTube
      </span>
    </div>
  );
}
