export function WinShellLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="currentColor" fillOpacity="0.1" />
      <rect x="7" y="7" width="9.5" height="9.5" rx="2.2" fill="var(--accent)" />
      <rect x="19.5" y="7" width="9.5" height="9.5" rx="2.2" fill="var(--accent)" fillOpacity="0.78" />
      <rect x="7" y="19.5" width="9.5" height="9.5" rx="2.2" fill="var(--accent)" fillOpacity="0.78" />
      <rect x="19.5" y="19.5" width="9.5" height="9.5" rx="2.2" fill="var(--accent)" fillOpacity="0.52" />
    </svg>
  );
}

export function Win11VmIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="5" y="5" width="18" height="18" rx="2.5" fill="#18A0FB" />
      <rect x="25" y="5" width="18" height="18" rx="2.5" fill="#0B84F3" />
      <rect x="5" y="25" width="18" height="18" rx="2.5" fill="#0B84F3" />
      <rect x="25" y="25" width="18" height="18" rx="2.5" fill="#0066D6" />
    </svg>
  );
}

export function ChromeBrandIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="#FFFFFF" />
      <path d="M24 4A20 20 0 0 1 41.32 14H24a10 10 0 0 0-8.66 5L6.68 14A20 20 0 0 1 24 4Z" fill="#EA4335" />
      <path d="M6.68 14 15.34 19A10 10 0 0 0 24 34l-5 8.66A20 20 0 0 1 6.68 14Z" fill="#34A853" />
      <path d="M24 14h17.32a20 20 0 0 1-22.32 28.66L24 34a10 10 0 0 0 0-20Z" fill="#FBBC05" />
      <circle cx="24" cy="24" r="10" fill="#FFFFFF" />
      <circle cx="24" cy="24" r="7.5" fill="#4285F4" />
    </svg>
  );
}

export function EdgeBrandIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="url(#edge_bg)" />
      <path
        d="M36 25.5c0-6.5-5.2-11.5-12-11.5-7.4 0-13.2 5.4-13.2 12.6 0 7.6 6.2 13.4 14.3 13.4 4.2 0 7.8-1.4 10.2-3.6-2.8 1-6.5 1.1-9.6-.4-3.7-1.8-5.7-5.1-5.4-8.6 0-3.2 2.4-5.7 5.5-5.7 2.8 0 4.6 1.7 5 4.2H36v-.4Z"
        fill="url(#edge_wave)"
      />
      <path
        d="M24 4c7.8 0 14.6 4.5 17.9 11.1-3.2-2.6-7.6-4.1-12.4-4.1-8.5 0-15.2 5.8-15.2 13.2 0 3.7 1.6 7.1 4.4 9.5C11.6 31.7 6 26.2 6 19.6 6 11 14 4 24 4Z"
        fill="#39D0B6"
        fillOpacity="0.88"
      />
      <defs>
        <linearGradient id="edge_bg" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0D579B" />
          <stop offset="1" stopColor="#0B93E3" />
        </linearGradient>
        <linearGradient id="edge_wave" x1="12" y1="18" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1FC2FF" />
          <stop offset="1" stopColor="#0661BA" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function StoreBrandIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M16 14v-3a8 8 0 1 1 16 0v3" stroke="#D1D5DB" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="6" y="13" width="36" height="29" rx="5" fill="#F8FAFC" />
      <rect x="16" y="20" width="7.2" height="7.2" rx="1.2" fill="#F25022" />
      <rect x="24.8" y="20" width="7.2" height="7.2" rx="1.2" fill="#7FBA00" />
      <rect x="16" y="28.8" width="7.2" height="7.2" rx="1.2" fill="#00A4EF" />
      <rect x="24.8" y="28.8" width="7.2" height="7.2" rx="1.2" fill="#FFB900" />
    </svg>
  );
}

export function TelegramBrandIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="#27A7E7" />
      <path
        d="M34.7 15.2 12.1 23.9c-1.5.6-1.5 1.5-.3 1.9l5.8 1.8 13.4-8.4c.6-.4 1.2-.2.7.2L20.9 29.2l-.4 6c.6 0 .9-.3 1.2-.6l2.9-2.8 6 4.4c1.1.6 1.9.3 2.2-1l3.9-18.3c.4-1.6-.6-2.3-2-1.7Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function VSCodeBrandIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M35 6 16.5 23.5 9.5 18 6 19.8v8.4l3.5 1.8 7-5.5L35 42l7-3.4V9.4L35 6Z" fill="#007ACC" />
      <path d="M35 6 17 24l18 18 7-3.4V9.4L35 6Zm0 10.6v14.8L25 24l10-7.4Z" fill="#1F9CF0" />
    </svg>
  );
}

export function GamesBrandIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="13" width="36" height="22" rx="11" fill="#7C6AF6" />
      <path d="M16 21v6M13 24h6" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="31" cy="22" r="2" fill="#FFFFFF" />
      <circle cx="35" cy="26" r="2" fill="#FFFFFF" />
    </svg>
  );
}
