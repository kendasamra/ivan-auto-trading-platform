import Image from "next/image";
import Link from "next/link";
import { product } from "@/product.config";
import { cn } from "@/core/lib/utils";

/** Product name and logo, both taken from product.config.ts. */
export function Brand({ className, href = "/" }: { className?: string; href?: string }) {
  const Icon = product.logoIcon;
  const logo = product.logo;
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      {logo ? (
        <Image
          src={logo.src}
          alt={logo.alt}
          width={logo.width}
          height={logo.height}
          priority
          unoptimized
          className="h-7 w-auto rounded-[3px] bg-white"
        />
      ) : (
        <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Icon className="size-4" />
        </span>
      )}
      <span>{product.name}</span>
    </Link>
  );
}
