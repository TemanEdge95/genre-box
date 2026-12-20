import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActions from "@mui/material/CardActions";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { text } from "../../text";

export function HowItWorks({ steps, onClose }: { steps: readonly string[]; onClose: () => void }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2">{text.howItWorks.title}</Typography>
        <ol className="steps">
          {steps.map((step, index) => (
            <li key={step}>
              <span className="step-index" aria-hidden="true">{index + 1}</span>
              <Typography>{step}</Typography>
            </li>
          ))}
        </ol>
      </CardContent>
      <CardActions>
        <Button variant="contained" onClick={onClose}>{text.actions.continue}</Button>
      </CardActions>
    </Card>
  );
}
