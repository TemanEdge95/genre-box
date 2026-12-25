import { createTheme, type ThemeOptions } from "@mui/material/styles";
import type { SchemeName } from "../preferences/scheme";
import { roundedAlertIcons } from "./alertIcons";

/**
 * One accent: teal.
 * Lighter and darker steps are the same teal, not a second hue.
 * #03DAC6 is the accent, #64FFDA is its light step, #018786 is its dark step.
 * On light surfaces, ink uses #018786 so the accent stays readable on white.
 */

const shared: ThemeOptions = {
  cssVariables: true,
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    button: { textTransform: "none", fontWeight: 500 },
  },
};

function components(scheme: SchemeName): ThemeOptions["components"] {
  const light = scheme === "light";
  const ink = light ? "#018786" : "#03DAC6";
  const fill = "#03DAC6";
  const muted = light ? "rgba(0, 0, 0, 0.6)" : "rgba(255, 255, 255, 0.6)";
  const text = light ? "rgba(0, 0, 0, 0.87)" : "rgba(255, 255, 255, 0.87)";
  const surface = light ? "#ffffff" : "#1E1E1E";
  const line = light ? "rgba(0, 0, 0, 0.12)" : "rgba(255, 255, 255, 0.12)";
  const idle = light ? "rgba(0, 0, 0, 0.12)" : "rgba(255, 255, 255, 0.12)";
  return {
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: surface,
        },
        grouped: {
          margin: 0,
          border: 0,
          borderRadius: 12,
          "&:not(:first-of-type)": { marginLeft: 0, borderLeft: 0 },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          minHeight: 40,
          borderRadius: 12,
          color: muted,
          textTransform: "none",
          fontWeight: 500,
          position: "relative",
          zIndex: 1,
          backgroundColor: "transparent",
          transition: "color 200ms cubic-bezier(0.4, 0, 0.2, 1)",
          "&.Mui-selected, &.Mui-selected:hover": {
            color: ink,
            backgroundColor: "transparent",
            boxShadow: "none",
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          paddingTop: 8,
          paddingBottom: 8,
        },
        sizeLarge: {
          paddingTop: 12,
          paddingBottom: 12,
        },
        contained: light
          ? {
              backgroundColor: fill,
              color: "#000000",
              "&:hover": { backgroundColor: "#64FFDA" },
            }
          : {},
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { paddingLeft: 4, paddingRight: 4 },
        icon: { marginLeft: 8, marginRight: 0 },
        label: { paddingLeft: 8, paddingRight: 12 },
      },
    },
    MuiRadio: {
      defaultProps: { color: "primary" },
      styleOverrides: {
        root: {
          color: muted,
          "&.Mui-checked": { color: ink },
        },
      },
    },
    MuiStepIcon: {
      styleOverrides: {
        root: {
          color: idle,
          "&.Mui-active, &.Mui-completed": { color: ink },
          "& .MuiStepIcon-text": { fill: "#000000" },
        },
      },
    },
    MuiAlert: {
      defaultProps: {
        iconMapping: roundedAlertIcons,
      },
      styleOverrides: {
        root: ({ ownerState }) => ({
          alignItems: "flex-start",
          borderRadius: 12,
          backgroundColor: surface,
          color: text,
          border: `1px solid ${line}`,
          "& .MuiAlert-icon": {
            color: ownerState.severity === "success" ? ink : ownerState.severity === "info" ? muted : light ? "#B00020" : "#CF6679",
          },
        }),
        icon: { opacity: 1, paddingTop: 8 },
        message: { color: text },
      },
    },
  };
}

function palette(scheme: SchemeName): ThemeOptions["palette"] {
  if (scheme === "light") {
    return {
      mode: "light",
      primary: {
        main: "#018786",
        light: "#03DAC6",
        dark: "#014840",
        contrastText: "#ffffff",
      },
      secondary: {
        main: "#018786",
        light: "#03DAC6",
        dark: "#014840",
        contrastText: "#ffffff",
      },
      background: { default: "#f5f5f5", paper: "#ffffff" },
      text: {
        primary: "rgba(0, 0, 0, 0.87)",
        secondary: "rgba(0, 0, 0, 0.6)",
        disabled: "rgba(0, 0, 0, 0.38)",
      },
      error: { main: "#B00020" },
      success: { main: "#018786" },
      divider: "rgba(0, 0, 0, 0.12)",
    };
  }
  return {
    mode: "dark",
    primary: {
      main: "#03DAC6",
      light: "#64FFDA",
      dark: "#018786",
      contrastText: "#000000",
    },
    secondary: {
      main: "#03DAC6",
      light: "#64FFDA",
      dark: "#018786",
      contrastText: "#000000",
    },
    background: { default: "#121212", paper: "#121212" },
    text: {
      primary: "rgba(255, 255, 255, 0.87)",
      secondary: "rgba(255, 255, 255, 0.6)",
      disabled: "rgba(255, 255, 255, 0.38)",
    },
    error: { main: "#CF6679" },
    success: { main: "#03DAC6" },
    divider: "rgba(255, 255, 255, 0.12)",
  };
}

export function themeFor(scheme: SchemeName) {
  return createTheme({
    ...shared,
    palette: palette(scheme),
    components: components(scheme),
  });
}

/** Dark Material theme kept for the current look. */
export const theme = themeFor("dark");
