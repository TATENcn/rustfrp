import type { ReactNode } from "react";
import {
  Button,
  type ButtonProps,
  type ButtonVariant,
} from "@astryxdesign/core/Button";

type ActionButtonProps = Omit<
  ButtonProps,
  "label" | "children" | "isLoading" | "isDisabled" | "variant"
> & {
  busy?: boolean;
  disabled?: boolean;
  /** `outline` is accepted as the legacy spelling of `secondary`. */
  variant?: ButtonVariant | "outline";
  children: ReactNode;
};

/**
 * Astryx Button that derives its accessible label from the visible text and
 * wires `busy` to the built-in loading state.
 */
export function ActionButton({
  busy,
  disabled,
  variant = "secondary",
  children,
  ...props
}: ActionButtonProps) {
  const label = typeof children === "string" ? children : "Action";
  return (
    <Button
      {...props}
      variant={variant === "outline" ? "secondary" : variant}
      label={label}
      isLoading={busy}
      isDisabled={disabled}
    >
      {children}
    </Button>
  );
}
