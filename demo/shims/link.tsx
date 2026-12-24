import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { address, go } from "../router";

export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    void go(href);
  };
  return <a href={address(href)} onClick={click} {...rest} />;
}
