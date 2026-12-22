import SvgIcon, { type SvgIconProps } from "@mui/material/SvgIcon";
import { IOS_SYMBOL_PATHS, IOS_SYMBOL_VIEWBOX } from "../iosSymbolPaths";
import { SYMBOL_PATHS, SYMBOL_VIEWBOX, type SymbolName } from "../symbolPaths";
import { useIconTheme } from "../useIconTheme";

export function SymbolIcon({ name, ...props }: SvgIconProps & { name: SymbolName }) {
  const glass = useIconTheme() === "glass";
  const paths = glass ? IOS_SYMBOL_PATHS[name] : SYMBOL_PATHS[name];
  return (
    <SvgIcon {...props} viewBox={glass ? IOS_SYMBOL_VIEWBOX : SYMBOL_VIEWBOX} data-symbol={name} data-icon-set={glass ? "ios" : "material"}>
      {paths.map((d) => (
        <path
          key={d}
          d={d}
          fill={glass ? "none" : undefined}
          stroke={glass ? "currentColor" : undefined}
          strokeWidth={glass ? 1.75 : undefined}
          strokeLinecap={glass ? "round" : undefined}
          strokeLinejoin={glass ? "round" : undefined}
        />
      ))}
    </SvgIcon>
  );
}

export function ExpandMoreSymbol(props: SvgIconProps) {
  return <SymbolIcon name="expand_more" {...props} />;
}
