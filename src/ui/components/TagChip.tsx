import { SymbolIcon } from "./SymbolIcon";
import Chip from "@mui/material/Chip";

export function TagChip(props: {
  tag: string;
  selected?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  removeLabel?: string;
  onClick?: () => void;
  onRemove?: () => void;
}) {
  const selected = Boolean(props.selected);
  const className = ["tag-chip", selected ? "is-selected" : "", props.readOnly ? "is-readonly" : ""]
    .filter(Boolean)
    .join(" ");

  if (props.readOnly) {
    return <Chip className={className} label={props.tag} variant="outlined" />;
  }

  if (props.onRemove) {
    return (
      <Chip
        className={className}
        label={props.tag}
        variant="outlined"
        color="primary"
        disabled={props.disabled}
        aria-label={props.removeLabel}
        deleteIcon={<SymbolIcon name="close" />}
        onClick={props.onRemove}
        onDelete={props.onRemove}
      />
    );
  }

  return (
    <Chip
      className={className}
      label={props.tag}
      clickable
      disabled={props.disabled}
      color="primary"
      variant={selected ? "filled" : "outlined"}
      aria-pressed={props.onClick ? selected : undefined}
      onClick={props.onClick}
    />
  );
}
