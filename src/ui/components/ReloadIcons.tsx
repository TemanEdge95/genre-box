import { useId, type ReactNode } from "react";
import SvgIcon, { type SvgIconProps } from "@mui/material/SvgIcon";

const REFRESH = "M17.65 6.35c-1.63-1.63-3.94-2.57-6.48-2.31-3.67.37-6.69 3.35-7.1 7.02C3.52 15.91 7.27 20 12 20c3.19 0 5.93-1.87 7.21-4.56.32-.67-.16-1.44-.9-1.44-.37 0-.72.2-.88.53-1.13 2.43-3.84 3.97-6.8 3.31-2.22-.49-4.01-2.3-4.48-4.52C5.31 9.44 8.26 6 12 6c1.66 0 3.14.69 4.22 1.78l-1.51 1.51c-.63.63-.19 1.71.7 1.71H19c.55 0 1-.45 1-1V6.41c0-.89-1.08-1.34-1.71-.71z";
const TAG = "M16.6 8.1c0-.55-.45-1-1-1h-2.4V5c0-.55-.45-1-1-1s-1 .45-1 1v2.1H8.4V5c0-.55-.45-1-1-1s-1 .45-1 1v2.1H4.4c-.55 0-1 .45-1 1s.45 1 1 1h2V12h-2c-.55 0-1 .45-1 1s.45 1 1 1h2v2.4c0 .55.45 1 1 1s1-.45 1-1V14h2.8v2.4c0 .55.45 1 1 1s1-.45 1-1V14h1.5c.55 0 1-.45 1-1s-.45-1-1-1h-1.5V9.1h2.4c.55 0 1-.45 1-1M11.2 12H8.4V9.1h2.8z";

function ReloadBadgeIcon(props: SvgIconProps & { children: ReactNode }) {
  const maskId = useId();
  const { children, ...iconProps } = props;
  return (
    <SvgIcon viewBox="0 0 24 24" {...iconProps}>
      <mask id={maskId}>
        <rect width="24" height="24" fill="#fff" />
        <circle cx="18.1" cy="18.1" r="5.7" fill="#000" />
      </mask>
      <g mask={`url(#${maskId})`}>{children}</g>
      <g transform="translate(12.4 12.4) scale(0.48)">
        <path d={REFRESH} />
      </g>
    </SvgIcon>
  );
}

export function ReloadPlaylistsIcon(props: SvgIconProps) {
  return (
    <ReloadBadgeIcon {...props}>
      <rect x="3" y="5.1" width="13.2" height="2.1" rx="1.05" />
      <rect x="3" y="9.4" width="13.2" height="2.1" rx="1.05" />
      <rect x="3" y="13.7" width="9.2" height="2.1" rx="1.05" />
    </ReloadBadgeIcon>
  );
}

export function ReloadGenresIcon(props: SvgIconProps) {
  return (
    <ReloadBadgeIcon {...props}>
      <path d={TAG} />
    </ReloadBadgeIcon>
  );
}
