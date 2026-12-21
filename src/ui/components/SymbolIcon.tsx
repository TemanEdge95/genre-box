import SvgIcon, { type SvgIconProps } from "@mui/material/SvgIcon";
import { SYMBOL_PATHS, SYMBOL_VIEWBOX, type SymbolName } from "../symbolPaths";

export function SymbolIcon({ name, ...props }: SvgIconProps & { name: SymbolName }) {
  return (
    <SvgIcon {...props} viewBox={SYMBOL_VIEWBOX} data-symbol={name}>
      {SYMBOL_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </SvgIcon>
  );
}

export function ExpandMoreSymbol(props: SvgIconProps) {
  return <SymbolIcon name="expand_more" {...props} />;
}
