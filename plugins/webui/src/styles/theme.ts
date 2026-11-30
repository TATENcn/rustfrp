import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

/**
 * Astryx neutral surfaces with a violet accent, matching the console's brand.
 * `color.accent` derives the whole accent scale (hover, muted, on-accent) so
 * contrast is computed by the theme instead of hand-picked per token.
 */
export const appTheme = defineTheme({
  name: "rustfrp",
  extends: neutralTheme,
  color: {
    accent: ["#7c3aed", "#a78bfa"],
  },
});
