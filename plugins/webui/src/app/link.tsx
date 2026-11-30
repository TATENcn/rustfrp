import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router-dom";

/**
 * Adapter for Astryx's LinkProvider: Astryx links pass `href`, React Router
 * links take `to`. Everything else (className, style, onClick, ref) is
 * forwarded unchanged.
 */
export function AppLink({
  href = "/",
  children,
  ...rest
}: Omit<ComponentProps<typeof Link>, "to"> & {
  href?: string;
  children?: ReactNode;
}) {
  return (
    <Link to={href} {...rest}>
      {children}
    </Link>
  );
}
