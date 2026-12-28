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

export function CheckCircleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" {...props}>
      <circle cx="8" cy="8" r="7" fill="#14832b" />
      <path d="M5 8.2l2 2 4-4.2" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MenuIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
