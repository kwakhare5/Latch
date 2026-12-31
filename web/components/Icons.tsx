import type { SVGProps } from "react";

export function LatchLogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      <circle cx="16" cy="16" r="3" fill="#ff6900" />
      <circle cx="16" cy="7.5" r="2.7" fill="#ff6900" />
      <circle cx="23.4" cy="11.8" r="2.5" fill="#ff6900" />
      <circle cx="23.4" cy="20.2" r="2.5" fill="#ff6900" />
      <circle cx="16" cy="24.5" r="2.7" fill="#ff6900" />
      <circle cx="8.6" cy="20.2" r="2.5" fill="#ff6900" />
      <circle cx="8.6" cy="11.8" r="2.5" fill="#ff6900" />
    </svg>
  );
}
