import Link from "@mui/material/Link";
import type { LibraryBrand, LibraryLinkKind } from "../../library/types";
import { text } from "../../text";

/** The library's icon, at the size its guidelines ask for at the least. */
export function BrandIcon({ brand, size = 24, decorative = false, className }: { brand: LibraryBrand; size?: number; decorative?: boolean; className?: string }) {
  return (
    <svg
      className={className ? `credit-icon ${className}` : "credit-icon"}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : brand.name}
    >
      <path d={brand.iconPath} fill="currentColor" />
    </svg>
  );
}

/** A link back to something shown from the library, marked with the library's icon. */
export function SourceLink({ brand, kind, id }: { brand: LibraryBrand; kind: LibraryLinkKind; id: string }) {
  const link = brand.linkFor(kind, id);
  return (
    <Link
      className="credit-link"
      href={link.href}
      underline="none"
      target={link.target}
      rel={link.rel}
      onClick={(event) => event.stopPropagation()}
    >
      <BrandIcon brand={brand} />
      <span>{text.library.openIn(brand.name)}</span>
    </Link>
  );
}
