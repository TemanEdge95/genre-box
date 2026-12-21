import { useId } from "react";
import type { Locale } from "../../text";

function GbFlag() {
  const clip = useId().replace(/:/g, "");
  const saltire = useId().replace(/:/g, "");
  return (
    <svg data-flag="gb" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <circle data-part="clip" cx="16" cy="16" r="16" />
        </clipPath>
        <clipPath id={saltire}>
          <path d="M16,16 h16 v16 z v16 h-16 z h-16 v-16 z v-16 h16 z" />
        </clipPath>
      </defs>
      <g data-part="soft" clipPath={`url(#${clip})`} opacity="0.78">
        <rect width="32" height="32" fill="#012169" />
        <path data-part="saltire" d="M0 0 32 32M32 0 0 32" stroke="#ffffff" strokeWidth="4.4" />
        <path data-part="saltire-red" d="M0 0 32 32M32 0 0 32" clipPath={`url(#${saltire})`} stroke="#c8102e" strokeWidth="2.6" />
        <path data-part="cross" d="M16 0v32M0 16h32" stroke="#ffffff" strokeWidth="7.2" />
        <path d="M16 0v32M0 16h32" stroke="#c8102e" strokeWidth="4.2" />
      </g>
    </svg>
  );
}

function RuFlag() {
  const clip = useId().replace(/:/g, "");
  return (
    <svg data-flag="ru" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <circle data-part="clip" cx="16" cy="16" r="16" />
        </clipPath>
      </defs>
      <g data-part="soft" clipPath={`url(#${clip})`} opacity="0.78">
        <rect data-part="band" width="32" height="10.67" fill="#ffffff" />
        <rect data-part="band" y="10.66" width="32" height="10.68" fill="#0039a6" />
        <rect data-part="band" y="21.33" width="32" height="10.67" fill="#d52b1e" />
      </g>
    </svg>
  );
}

/** A drawn flag for a locale, clipped to a circle. */
export function LocaleMark({ locale }: { locale: Locale }) {
  return (
    <span className={`locale-mark locale-mark-${locale}`} aria-hidden="true">
      {locale === "en" ? <GbFlag /> : <RuFlag />}
    </span>
  );
}
