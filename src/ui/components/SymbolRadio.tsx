import Radio, { type RadioProps } from "@mui/material/Radio";
import { SymbolIcon } from "./SymbolIcon";

export function SymbolRadio(props: RadioProps) {
  return (
    <Radio
      {...props}
      icon={<SymbolIcon name="radio_button_unchecked" />}
      checkedIcon={<SymbolIcon name="radio_button_checked" />}
    />
  );
}
