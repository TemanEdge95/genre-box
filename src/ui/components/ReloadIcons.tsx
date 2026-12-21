import { useId } from "react";
import SvgIcon, { type SvgIconProps } from "@mui/material/SvgIcon";
import { SYMBOL_PATHS, SYMBOL_VIEWBOX } from "../symbolPaths";

function ReloadBadgeIcon(props: SvgIconProps & { glyph: "format_list_bulleted" | "tag" }) {
  const maskId = useId();
  const { glyph, ...iconProps } = props;
  return (
    <SvgIcon {...iconProps} viewBox={SYMBOL_VIEWBOX}>
      <mask id={maskId}>
        <rect x="0" y="-960" width="960" height="960" fill="#fff" />
        <circle cx="720" cy="-240" r="250" fill="#000" />
      </mask>
      <g mask={`url(#${maskId})`} data-symbol={glyph}>
        {SYMBOL_PATHS[glyph].map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g data-symbol="refresh" transform="translate(430 -40) scale(0.52)">
        {SYMBOL_PATHS.refresh.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </SvgIcon>
  );
}

export function ReloadPlaylistsIcon(props: SvgIconProps) {
  return <ReloadBadgeIcon {...props} glyph="format_list_bulleted" />;
}

export function ReloadGenresIcon(props: SvgIconProps) {
  return <ReloadBadgeIcon {...props} glyph="tag" />;
}
