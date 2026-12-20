import { createTheme } from "@mui/material/styles";
import { roundedAlertIcons } from "./alertIcons";

/**
 * Material dark surfaces (#121212) with one accent: teal.
 * Lighter and darker steps are the same teal, not a second hue.
 * #03DAC6 is the accent, #64FFDA is its light step, #018786 is its dark step.
 */
export const theme = createTheme({
  cssVariables: true,
  palette: {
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
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
    button: { textTransform: "none", fontWeight: 500 },
  },
  components: {
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: "#1E1E1E",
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
          color: "rgba(255, 255, 255, 0.6)",
          textTransform: "none",
          fontWeight: 500,
          position: "relative",
          zIndex: 1,
          backgroundColor: "transparent",
          transition: "color 200ms cubic-bezier(0.4, 0, 0.2, 1)",
          "&.Mui-selected, &.Mui-selected:hover": {
            color: "#03DAC6",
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
          color: "rgba(255, 255, 255, 0.6)",
          "&.Mui-checked": { color: "#03DAC6" },
        },
      },
    },
    MuiStepIcon: {
      styleOverrides: {
        root: {
          color: "rgba(255, 255, 255, 0.12)",
          "&.Mui-active, &.Mui-completed": { color: "#03DAC6" },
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
          backgroundColor: "#1E1E1E",
          color: "rgba(255, 255, 255, 0.87)",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          "& .MuiAlert-icon": {
            color: ownerState.severity === "success" ? "#03DAC6" : ownerState.severity === "info" ? "rgba(255, 255, 255, 0.6)" : "#CF6679",
          },
        }),
        icon: { opacity: 1, paddingTop: 8 },
        message: { color: "rgba(255, 255, 255, 0.87)" },
      },
    },
  },
});
