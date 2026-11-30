import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

export type ThemeMode = "system" | "light" | "dark";

export interface Preferences {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const MODES: ThemeMode[] = ["light", "dark", "system"];

function initialMode(): ThemeMode {
  try {
    const mode = JSON.parse(
      localStorage.getItem("rustfrp-ui-preferences") || "{}",
    ).mode;
    return MODES.includes(mode) ? mode : "system";
  } catch {
    return "system";
  }
}

const SettingsContext = createContext<Preferences | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(initialMode);
  // Astryx's Theme owns color-scheme through data-theme; persist the choice so
  // the next launch paints the same mode.
  localStorage.setItem(
    "rustfrp-ui-preferences",
    JSON.stringify({ version: 2, mode }),
  );
  return (
    <SettingsContext.Provider value={{ mode, setMode: (next) => setMode(next) }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function usePreferences(): Preferences {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("Missing PreferencesProvider");
  return context;
}
