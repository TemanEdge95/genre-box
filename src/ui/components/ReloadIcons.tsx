import { useId } from "react";
import SvgIcon, { type SvgIconProps } from "@mui/material/SvgIcon";
import { IOS_SYMBOL_PATHS, IOS_SYMBOL_VIEWBOX } from "../iosSymbolPaths";
import { SYMBOL_PATHS, SYMBOL_VIEWBOX } from "../symbolPaths";
import { useIconTheme } from "../useIconTheme";

function ReloadBadgeIcon(props: SvgIconProps & { glyph: "format_list_bulleted" | "tag" }) {
  const maskId = useId();
  const glass = useIconTheme() === "glass";
  const { glyph, ...iconProps } = props;
  const paths = glass ? IOS_SYMBOL_PATHS : SYMBOL_PATHS;
  const stroke = glass
    ? { fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const }
    : {};
  return (
    <SvgIcon {...iconProps} viewBox={glass ? IOS_SYMBOL_VIEWBOX : SYMBOL_VIEWBOX} data-icon-set={glass ? "ios" : "material"}>
      <mask id={maskId}>
        {glass ? (
          <>
            <rect x="0" y="0" width="24" height="24" fill="#fff" />
            <circle cx="18" cy="18" r="6.4" fill="#000" />
          </>
        ) : (
          <>
            <rect x="0" y="-960" width="960" height="960" fill="#fff" />
            <circle cx="720" cy="-240" r="250" fill="#000" />
          </>
        )}
      </mask>
      <g mask={`url(#${maskId})`} data-symbol={glyph}>
        {paths[glyph].map((d) => (
          <path key={d} d={d} {...stroke} />
        ))}
      </g>
      <g data-symbol="refresh" transform={glass ? "translate(11.1 11.1) scale(0.52)" : "translate(430 -40) scale(0.52)"}>
        {paths.refresh.map((d) => (
          <path key={d} d={d} {...stroke} />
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
