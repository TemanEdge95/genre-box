import { SymbolIcon } from "./SymbolIcon";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { useEffect, useRef, type ReactNode } from "react";
import { scrollErrorIntoView } from "../scrollError";
import type { CompareResult } from "../../compare/apply";
import { finishedCount, unfinishedParts } from "../../plan/progress";
import { text } from "../../text";

function Stat({ value, label, icon, failed }: { value: number; label: string; icon: ReactNode; failed?: boolean }) {
  const tone = value === 0 ? "stat" : failed ? "stat is-failed" : "stat is-hot";
  return (
    <Box className={tone}>
      <Typography className="stat-value">{value}</Typography>
      <Box className="stat-label">
        <span className="stat-icon">{icon}</span>
        <Typography className="stat-caption" variant="body2" color="text.secondary">{label}</Typography>
      </Box>
    </Box>
  );
}

export function CompareResultView(props: {
  result: CompareResult;
  onRetry: () => Promise<void>;
  quotaNotice?: string | null;
  continueDisabled?: boolean;
}) {
  const sum = (entries: Array<{ trackIds: string[] }>) => entries.reduce((total, entry) => total + entry.trackIds.length, 0);
  const progress = finishedCount(props.result.parts);
  const unfinished = unfinishedParts(props.result.parts, props.result.failed.length);
  const firstError = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (props.result.failed.length > 0) scrollErrorIntoView(firstError.current);
  }, [props.result.failed]);
  return (
    <>
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2">{text.result.title}</Typography>
        <Box className="stats">
          <Stat value={sum(props.result.added)} label={text.result.added} icon={<SymbolIcon name="add" aria-hidden="true" />} />
          <Stat value={sum(props.result.removed)} label={text.result.removed} icon={<SymbolIcon name="remove" aria-hidden="true" />} />
          <Stat value={props.result.failed.length} label={text.result.failed} icon={<SymbolIcon name="warning" aria-hidden="true" />} failed />
        </Box>
        {progress ? <Typography variant="body2">{text.result.stepsFinished(progress.done, progress.total)}</Typography> : null}
        {props.result.stopped?.reason === "unknown" ? <Alert severity="warning">{text.result.unanswered}</Alert> : null}
        {props.result.failed.map((failure, index) => (
          <Alert key={index} ref={index === 0 ? firstError : undefined} className="error-alert" severity="error">
            {props.quotaNotice && (failure.message === text.library.quotaExceeded || props.result.stopped?.reason === "quota") ? props.quotaNotice : failure.message}
          </Alert>
        ))}
        {unfinished ? (
          <Box className="actions">
            <Button variant="outlined" disabled={props.continueDisabled} onClick={() => void props.onRetry()}>
              {props.result.parts ? text.actions.continue : text.actions.retry}
            </Button>
          </Box>
        ) : null}
      </CardContent>
    </Card>
    </>
  );
}
