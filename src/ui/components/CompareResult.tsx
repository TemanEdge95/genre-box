import AddRounded from "@mui/icons-material/AddRounded";
import ReportProblemRounded from "@mui/icons-material/ReportProblemRounded";
import RemoveRounded from "@mui/icons-material/RemoveRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import type { CompareResult } from "../../compare/apply";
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
}) {
  const sum = (entries: Array<{ trackIds: string[] }>) => entries.reduce((total, entry) => total + entry.trackIds.length, 0);
  return (
    <>
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2">{text.result.title}</Typography>
        <Box className="stats">
          <Stat value={sum(props.result.added)} label={text.result.added} icon={<AddRounded aria-hidden="true" />} />
          <Stat value={sum(props.result.removed)} label={text.result.removed} icon={<RemoveRounded aria-hidden="true" />} />
          <Stat value={props.result.failed.length} label={text.result.failed} icon={<ReportProblemRounded aria-hidden="true" />} failed />
        </Box>
        {props.result.failed.map((failure, index) => (
          <Alert key={index} severity="error">
            {props.quotaNotice && failure.message === text.library.quotaExceeded ? props.quotaNotice : failure.message}
          </Alert>
        ))}
        {props.result.failed.length > 0 ? (
          <Box className="actions">
            <Button variant="outlined" onClick={() => void props.onRetry()}>{text.actions.retry}</Button>
          </Box>
        ) : null}
      </CardContent>
    </Card>
    </>
  );
}
