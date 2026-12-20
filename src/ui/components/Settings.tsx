import { useRef, useState } from "react";
import CheckRounded from "@mui/icons-material/CheckRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { AppController } from "../../app/controller";
import { APP_VERSION } from "../../app/version";
import type { LibraryAccount } from "../../library/types";
import { LOCALE_NAMES, LOCALES, text, type Locale } from "../../text";
import { BrandIcon } from "./Credit";
import { LocaleMark } from "./LocaleMark";

export function Settings({
  controller,
  account,
  locale,
  onLocale,
  onDisconnect,
  onImported,
}: {
  controller: AppController;
  account: LibraryAccount | null;
  locale: Locale;
  onLocale: (locale: Locale) => void;
  onDisconnect: () => void;
  /** Reloads the open sort, compare, and playlist list after a file is brought in. */
  onImported?: () => Promise<void>;
}) {
  const { setup, genreSetups } = controller;
  const sections = [setup, ...genreSetups];
  const keyOf = (section: (typeof sections)[number], fieldId: string) => `${section.label}:${fieldId}`;
  const fileInput = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(sections.flatMap((section) => section.fields.map((field) => [keyOf(section, field.id), section.getValue(field.id)]))),
  );
  const [unlocked, setUnlocked] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState("");
  function save() {
    for (const section of sections) {
      for (const field of section.fields) section.setValue(field.id, values[keyOf(section, field.id)] ?? "");
    }
    setUnlocked({});
    setMessage(text.settings.saved);
  }
  function exportMemory() {
    void controller.exportMemory().then((file) => {
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "genre-box-memory.json";
      link.click();
    });
  }
  function importMemory(file: File) {
    if (!window.confirm(text.settings.confirmReplace)) return;
    void file.text().then(async (contents) => {
      try {
        await controller.importMemory(JSON.parse(contents));
        setValues(
          Object.fromEntries(sections.flatMap((section) => section.fields.map((field) => [keyOf(section, field.id), section.getValue(field.id)]))),
        );
        setUnlocked({});
        await onImported?.();
        setMessage(text.settings.memoryReplaced);
      } catch (reason) {
        setMessage(reason instanceof Error ? reason.message : text.errors.notMemoryFile);
      }
    });
  }
  return (
    <div className="settings-stack">
      <Typography variant="h5" component="h2">{text.settings.title}</Typography>
      <Card>
        <CardContent>
          <Box component="section" aria-labelledby="settings-account">
            <Typography variant="h6" component="h3" id="settings-account">{text.settings.account}</Typography>
            {account ? (
              <Box className="account-block">
                <Chip
                  icon={<BrandIcon brand={controller.brand} size={18} />}
                  label={text.account.line(account.providerLabel, account.userLabel)}
                  variant="outlined"
                />
                <Button variant="outlined" onClick={onDisconnect}>{text.actions.disconnect}</Button>
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">{text.settings.signedOut}</Typography>
            )}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Box component="section" aria-labelledby="settings-locale">
            <Typography variant="h6" component="h3" id="settings-locale">{text.settings.locale}</Typography>
            <ul className="list locale-list" role="listbox" aria-label={text.settings.locale}>
              {LOCALES.map((item) => {
                const choose = () => onLocale(item);
                return (
                  <li
                    key={item}
                    className="list-item"
                    role="option"
                    aria-selected={item === locale}
                    tabIndex={0}
                    onClick={choose}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        choose();
                      }
                    }}
                  >
                    <LocaleMark locale={item} />
                    <span className="list-main">
                      <span className="list-title">{LOCALE_NAMES[item]}</span>
                    </span>
                    {item === locale ? (
                      <span className="list-check" aria-hidden="true">
                        <CheckRounded />
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Box component="section" aria-labelledby="settings-api">
            <Typography variant="h6" component="h3" id="settings-api">{text.settings.api}</Typography>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {sections.map((section, index) => (
                <Box key={section.label} className="setup-section">
                  <Typography variant="subtitle1" component="h4">{section.label}</Typography>
                  {index > 0 ? (
                    <Typography variant="body2" color="text.secondary">{(section as { caption?: string }).caption || text.settings.optionalSource}</Typography>
                  ) : null}
                  {section.fields.map((field) => {
                    const key = keyOf(section, field.id);
                    const saved = section.getValue(field.id);
                    const locked = Boolean(saved) && !unlocked[key];
                    return (
                      <Box key={field.id} className="setup-field">
                        <TextField
                          label={field.label}
                          value={values[key] ?? ""}
                          helperText={field.hint}
                          fullWidth
                          margin="dense"
                          type={saved ? "password" : "text"}
                          slotProps={{ htmlInput: { readOnly: locked, autoComplete: "off" } }}
                          onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
                        />
                        {locked ? (
                          <Button variant="outlined" onClick={() => setUnlocked((current) => ({ ...current, [key]: true }))}>
                            {text.settings.changeKey}
                          </Button>
                        ) : null}
                      </Box>
                    );
                  })}
                  {section.details.map((detail) => (
                    <Typography key={detail.label} variant="body2" color="text.secondary">{text.settings.detail(detail.label, detail.value)}</Typography>
                  ))}
                </Box>
              ))}
            </Stack>
            <Typography className="settings-phone-hint" variant="body2" color="text.secondary">{text.settings.phoneHint}</Typography>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Box component="section" className="settings-memory" aria-labelledby="settings-memory">
            <Typography variant="h6" component="h3" id="settings-memory">{text.settings.memory}</Typography>
            <Typography variant="body2" color="text.secondary">{text.settings.memoryHint}</Typography>
            <Box className="actions">
              <Button variant="contained" onClick={save}>{text.actions.save}</Button>
              <Button variant="outlined" onClick={exportMemory}>{text.actions.exportMemory}</Button>
              <Button variant="outlined" onClick={() => fileInput.current?.click()}>{text.actions.importMemory}</Button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) importMemory(file);
                }}
              />
            </Box>
            {message ? <Alert severity="success" aria-live="polite">{message}</Alert> : null}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Box component="section" aria-labelledby="settings-about">
            <Typography variant="h6" component="h3" id="settings-about">{text.settings.about}</Typography>
            <Typography variant="body2" color="text.secondary">{text.settings.detail(text.settings.version, APP_VERSION)}</Typography>
          </Box>
        </CardContent>
      </Card>
    </div>
  );
}
