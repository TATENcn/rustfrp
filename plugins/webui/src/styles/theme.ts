import {
  defineTheme,
  type DefineThemeInput,
} from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

/**
 * Astryx neutral surfaces with a violet accent, matching the console's brand.
 * `color.accent` derives the whole accent scale (hover, muted, on-accent) so
 * contrast is computed by the theme instead of hand-picked per token.
 *
 * Cards get 20px of inner padding instead of the 16px default: the console's
 * card content (titles, controls, hints) read cramped against the border.
 */
const layoutTokens = {
  "--astryx-card-padding": "var(--spacing-5)",
} as unknown as DefineThemeInput["tokens"];

export const appTheme = defineTheme({
  name: "rustfrp",
  extends: neutralTheme,
  color: {
    accent: ["#7c3aed", "#a78bfa"],
  },
  tokens: layoutTokens,
});
