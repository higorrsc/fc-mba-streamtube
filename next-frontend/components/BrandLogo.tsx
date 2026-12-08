import Image from "next/image";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "" }: BrandLogoProps) {
  return (
    <div className={`flex items-center gap-[var(--spacing-2)] ${className}`.trim()}>
      <Image
        src="/icons/streamtube-logo.svg"
        alt="StreamTube"
        width={40}
        height={40}
        className="shrink-0"
        priority
      />
      <span className="text-heading-h1 text-[var(--foreground)] whitespace-nowrap">
        StreamTube
      </span>
    </div>
  );
}
