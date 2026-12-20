import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { text } from "../../text";

export function ProgressBar({ message, onStop }: { message: string; onStop: () => void }) {
  return (
    <Box className="progress motion-enter" role="status">
      <LinearProgress aria-label={message} />
      <Box className="progress-row">
        <Typography variant="body2" color="text.secondary">{message}</Typography>
        <Button onClick={onStop}>{text.actions.stop}</Button>
      </Box>
    </Box>
  );
}
