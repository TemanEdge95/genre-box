import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { ExpandMoreSymbol } from "./SymbolIcon";
import { SymbolSwitch } from "./SymbolSwitch";
import type { AppController } from "../../app/controller";
import { APP_VERSION } from "../../app/version";
import type { LibraryAccount } from "../../library/types";
import { applyScheme, readScheme, saveScheme, type SchemeName } from "../../preferences/scheme";
import { applyTheme, readTheme, saveTheme, type ThemeName } from "../../preferences/theme";
import { LOCALES, accountLineFor, text, type Locale } from "../../text";
import { BrandIcon } from "./Credit";
import { LocaleMark } from "./LocaleMark";

export interface SettingsEditor {
  dirty: boolean;
  save: () => void;
  discard: () => void;
}

export function Settings({
  controller,
  account,
  locale,
  onLocale,
  onDisconnect,
  onImported,
  onCleared,
  onEditorChange,
}: {
  controller: AppController;
  account: LibraryAccount | null;
  locale: Locale;
  onLocale: (locale: Locale) => void;
  onDisconnect: () => void;
  /** Reloads the open sort, compare, and playlist list after a file is brought in. */
  onImported?: () => Promise<void>;
  /** Leaves the playlist list empty after saved data is cleared, so the user can load again. */
  onCleared?: () => void | Promise<void>;
  onEditorChange?: (editor: SettingsEditor) => void;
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
  const [lightLoads, setLightLoads] = useState(() => controller.lightLoads?.() ?? true);
  const [themeName, setThemeName] = useState<ThemeName>(() => readTheme());
  const [schemeName, setSchemeName] = useState<SchemeName>(() => readScheme());
  const [clearAsk, setClearAsk] = useState(false);
  const dirty = sections.some((section) =>
    section.fields.some((field) => (values[keyOf(section, field.id)] ?? "") !== section.getValue(field.id)),
  );
  function readValues() {
    return Object.fromEntries(sections.flatMap((section) => section.fields.map((field) => [keyOf(section, field.id), section.getValue(field.id)])));
  }
  function save() {
    for (const section of sections) {
      for (const field of section.fields) section.setValue(field.id, values[keyOf(section, field.id)] ?? "");
    }
    setValues(readValues());
    setUnlocked({});
    setMessage(text.settings.saved);
  }
  function discard() {
    setValues(readValues());
    setUnlocked({});
  }
  useEffect(() => {
    onEditorChange?.({ dirty, save, discard });
  });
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
        setValues(readValues());
        setUnlocked({});
        await onImported?.();
        setLightLoads(controller.lightLoads?.() ?? true);
        setMessage(text.settings.memoryReplaced);
      } catch (reason) {
        setMessage(reason instanceof Error ? reason.message : text.errors.notMemoryFile);
      }
    });
  }
  function clearSavedData() {
    setClearAsk(false);
    void controller.clearSavedData?.().then(async () => {
      await onCleared?.();
      setMessage(text.settings.dataCleared);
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
                  label={accountLineFor(account, controller.brand.name)}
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
            <FormControl fullWidth className="locale-select">
              <Select
                labelId="settings-locale"
                value={locale}
                IconComponent={ExpandMoreSymbol}
                MenuProps={{ slotProps: { paper: { className: "locale-menu" } } }}
                renderValue={(value) => (
                  <span className="locale-select-value">
                    <LocaleMark locale={value} />
                    {text.locales[value]}
                  </span>
                )}
                onChange={(event) => onLocale(event.target.value)}
              >
                {LOCALES.map((item) => (
                  <MenuItem key={item} value={item}>
                    <span className="locale-select-value">
                      <LocaleMark locale={item} />
                      {text.locales[item]}
                    </span>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Box component="section" aria-labelledby="settings-theme">
            <Typography variant="h6" component="h3" id="settings-theme">{text.settings.theme}</Typography>
            <Typography variant="body2" color="text.secondary">{text.settings.themeHint}</Typography>
            <FormControl fullWidth className="locale-select">
              <Select
                labelId="settings-theme"
                value={themeName}
                IconComponent={ExpandMoreSymbol}
                MenuProps={{ slotProps: { paper: { className: "locale-menu" } } }}
                onChange={(event) => {
                  const next = event.target.value as ThemeName;
                  saveTheme(next);
                  applyTheme(next);
                  setThemeName(next);
                }}
              >
                <MenuItem value="plain">{text.settings.themePlain}</MenuItem>
                <MenuItem value="glass">{text.settings.themeGlass}</MenuItem>
              </Select>
            </FormControl>
            <Typography variant="body2" color="text.secondary" id="settings-scheme" sx={{ mt: 2 }}>
              {text.settings.appearance}
            </Typography>
            <FormControl fullWidth className="locale-select">
              <Select
                labelId="settings-scheme"
                value={schemeName}
                IconComponent={ExpandMoreSymbol}
                MenuProps={{ slotProps: { paper: { className: "locale-menu" } } }}
                onChange={(event) => {
                  const next = event.target.value as SchemeName;
                  saveScheme(next);
                  applyScheme(next);
                  setSchemeName(next);
                }}
              >
                <MenuItem value="light">{text.settings.schemeLight}</MenuItem>
                <MenuItem value="dark">{text.settings.schemeDark}</MenuItem>
              </Select>
            </FormControl>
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
          <Box component="section" className="settings-memory" aria-labelledby="settings-loading">
            <Typography variant="h6" component="h3" id="settings-loading">{text.settings.loading}</Typography>
            <FormControlLabel
              control={
                <SymbolSwitch
                  checked={lightLoads}
                  onChange={(_, checked) => {
                    controller.setLightLoads?.(checked);
                    setLightLoads(checked);
                  }}
                />
              }
              label={text.settings.lightLoads}
            />
            <Typography variant="body2" color="text.secondary">
              {lightLoads ? text.settings.lightLoadsOn : text.settings.lightLoadsOff}
            </Typography>
            <Box className="actions">
              <Button variant="outlined" onClick={() => setClearAsk(true)}>{text.settings.clearData}</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Box component="section" className="settings-memory" aria-labelledby="settings-memory">
            <Typography variant="h6" component="h3" id="settings-memory">{text.settings.memory}</Typography>
            <Typography variant="body2" color="text.secondary">{text.settings.memoryHint}</Typography>
            <Box className="actions">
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
      <Dialog
        open={clearAsk}
        onClose={() => setClearAsk(false)}
        aria-labelledby="clear-ask"
        slotProps={{ paper: { className: "leave-dialog" } }}
      >
        <DialogContent>
          <Typography id="clear-ask">{text.settings.confirmClear}</Typography>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={() => setClearAsk(false)}>{text.settings.keepData}</Button>
          <Button variant="contained" onClick={clearSavedData}>{text.settings.clearData}</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
