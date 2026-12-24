import { SymbolIcon } from "./SymbolIcon";
import MuiAppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import type { LibraryBrand } from "../../library/types";
import { text } from "../../text";
import { appAssetPath } from "../../app/basePath";
import { useIconTheme } from "../useIconTheme";
import { BrandIcon } from "./Credit";

function BrandMark() {
  const glass = useIconTheme() === "glass";
  const file = glass ? "icon-glass.svg" : "icon.svg";
  return <img className="brand-mark" src={appAssetPath(file, import.meta.env.BASE_URL)} alt="" />;
}

export function AppBar(props: {
  accountLine: string | null;
  brand: LibraryBrand;
  showNav: boolean;
  settingsOpen: boolean;
  showSettings: boolean;
  onSettings: () => void;
  onMainPage: () => void;
  children?: React.ReactNode;
}) {
  return (
    <>
      <MuiAppBar className="app-bar-fixed" position="fixed" color="default" elevation={4}>
        <Toolbar className="app-bar">
          <Box className="brand">
            <BrandMark />
            <Typography variant="h6" component="h1">{text.appName}</Typography>
          </Box>
          {props.accountLine ? (
            <Chip
              className="account-chip"
              icon={<BrandIcon brand={props.brand} size={18} />}
              label={props.accountLine}
              aria-label={props.accountLine}
              variant="outlined"
            />
          ) : null}
          {props.showNav && (props.settingsOpen || props.showSettings) ? (
            <nav className="app-nav">
              {props.settingsOpen ? (
                <IconButton color="inherit" aria-label={text.actions.mainPage} onClick={props.onMainPage}>
                  <SymbolIcon name="home" />
                </IconButton>
              ) : (
                <IconButton color="inherit" aria-label={text.actions.settings} onClick={props.onSettings}>
                  <SymbolIcon name="settings" />
                </IconButton>
              )}
            </nav>
          ) : null}
        </Toolbar>
        {props.children}
      </MuiAppBar>
      <div className={props.children ? "app-bar-space has-progress" : "app-bar-space"} aria-hidden="true" />
    </>
  );
}
