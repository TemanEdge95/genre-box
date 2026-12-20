import Typography from "@mui/material/Typography";
import { text } from "../../text";
import { WaitFigure } from "./WaitFigure";

/** Empty view: the outlined crate from sort and compare, with the empty-list line under it. */
export function EmptyList(props: { message?: string }) {
  return (
    <div className="empty-list">
      <WaitFigure kind="empty-crate" />
      <Typography variant="body2" color="text.secondary">{props.message ?? text.plan.emptyFilter}</Typography>
    </div>
  );
}
