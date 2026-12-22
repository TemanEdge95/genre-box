import { useEffect, useState, type ReactNode } from "react";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { AppController } from "../../app/controller";
import { text } from "../../text";
import { BrandIcon } from "./Credit";
import { SymbolIcon } from "./SymbolIcon";
import type { SymbolName } from "../symbolPaths";

const OPEN_WAIT_MS = 600;

function StepHeading({ icon, children }: { icon: SymbolName; children: ReactNode }) {
  return (
    <div className="setup-heading">
      <SymbolIcon name={icon} aria-hidden="true" />
      <Typography variant="h6" component="h3">{children}</Typography>
    </div>
  );
}

export function SetupGuide({
  controller,
  onConnect,
}: {
  controller: AppController;
  onConnect: () => void;
}) {
  const { setup } = controller;
  const field = setup.fields[0];
  const [step, setStep] = useState(0);
  const [value, setValue] = useState(() => (field ? setup.getValue(field.id) : ""));
  const [opening, setOpening] = useState(false);
  const libraryName = setup.label;
  const ready = Boolean(value.trim());

  useEffect(() => {
    if (!opening) return;
    const timer = setTimeout(() => setOpening(false), OPEN_WAIT_MS);
    return () => clearTimeout(timer);
  }, [opening]);

  function openDeveloperPage() {
    const href = setup.setupPage?.href;
    if (!href) return;
    setOpening(true);
    window.open(href, "_blank", "noopener,noreferrer");
  }

  function connectWithClientId() {
    if (!field || !ready) return;
    setup.setValue(field.id, value);
    onConnect();
  }

  return (
    <>
      <Card className="setup-guide">
        <CardContent>
          <Typography variant="h5" component="h2">{text.setup.title}</Typography>
          {step === 0 ? (
            <div className="setup-step">
              <StepHeading icon="info">{text.setup.whyTitle}</StepHeading>
              <Typography color="text.secondary">{text.setup.why(libraryName)}</Typography>
            </div>
          ) : null}
          {step === 1 ? (
            <div className="setup-step">
              <StepHeading icon="account_circle">{text.setup.dashboardTitle}</StepHeading>
              <Typography color="text.secondary">{text.setup.dashboardBody(libraryName)}</Typography>
              {setup.setupPage ? (
                <Button
                  variant="outlined"
                  loading={opening}
                  aria-label={opening ? text.setup.opening : text.setup.open}
                  onClick={openDeveloperPage}
                >
                  {text.setup.open}
                </Button>
              ) : null}
            </div>
          ) : null}
          {step === 2 ? (
            <div className="setup-step">
              <StepHeading icon="playlist_add">{text.setup.appTitle}</StepHeading>
              <Typography color="text.secondary">{text.setup.appBody}</Typography>
              {setup.details.map((detail) => (
                <Typography key={detail.label} className="setup-detail">{text.settings.detail(detail.label, detail.value)}</Typography>
              ))}
            </div>
          ) : null}
          {step >= 3 && field ? (
            <div className="setup-step">
              <StepHeading icon="tag">{text.setup.idTitle}</StepHeading>
              <Typography color="text.secondary">{text.setup.idBody}</Typography>
              <TextField
                fullWidth
                label={field.label}
                value={value}
                helperText={field.hint}
                onChange={(event) => setValue(event.target.value)}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>
      <Paper component="nav" className="bottom-nav" elevation={8} square aria-label={text.setup.actionsLabel}>
        <div className="bottom-nav-inner">
          {step < 3 ? (
            <Button className="connect-action" variant="contained" size="large" onClick={() => setStep((current) => current + 1)}>
              {text.actions.continue}
            </Button>
          ) : (
            <Button
              className="connect-action"
              variant="contained"
              size="large"
              startIcon={<BrandIcon brand={controller.brand} decorative />}
              disabled={!ready}
              onClick={connectWithClientId}
            >
              {text.actions.connect(libraryName)}
            </Button>
          )}
        </div>
      </Paper>
    </>
  );
}
