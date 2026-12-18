const paths = {
  play: <path d="M8 5.5v13l10-6.5z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  stop: <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none" />,
  prev: (
    <>
      <path d="M18 5v14L8 12z" fill="currentColor" stroke="none" />
      <rect x="5" y="5" width="2.5" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  next: (
    <>
      <path d="M6 5v14l10-7z" fill="currentColor" stroke="none" />
      <rect x="16.5" y="5" width="2.5" height="14" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  repeat: (
    <>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </>
  ),
  metronome: (
    <>
      <path d="M9 4h6l4 16H5z" />
      <path d="M12 20l4-12" />
      <path d="M7 16h8" />
    </>
  ),
  follow: (
    <>
      <path d="M4 7h10a4 4 0 0 1 4 4v6" />
      <path d="M14 13l4 4 4-4" />
      <path d="M4 4v6" />
    </>
  ),
  loop: (
    <>
      <path d="M17 2l3 3-3 3" />
      <path d="M4 5h13a3 3 0 0 1 3 3v2" />
      <path d="M7 22l-3-3 3-3" />
      <path d="M20 19H7a3 3 0 0 1-3-3v-2" />
    </>
  ),
  record: <circle cx="12" cy="12" r="5" fill="currentColor" stroke="none" />,
  download: (
    <>
      <path d="M12 3v11" />
      <path d="M8 10l4 4 4-4" />
      <path d="M5 20h14" />
    </>
  ),
  print: (
    <>
      <path d="M7 8V3h10v5" />
      <path d="M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M7 14h10v7H7z" />
    </>
  ),
  file: (
    <>
      <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
      <path d="M14 2v5h5" />
      <path d="M9 13h6M9 17h6" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.1 0l3.5-3.5a5 5 0 0 0-7.1-7.1l-2 2" />
      <path d="M14 11a5 5 0 0 0-7.1 0L3.4 14.5a5 5 0 1 0 7.1 7.1l2-2" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5l10-2v13" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="16" r="2" />
    </>
  ),
  settings: (
    <>
      <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" />
      <path d="M19 12a7 7 0 0 0-.1-1l2.1-1.6-1.5-2.6-2.4 1a7 7 0 0 0-1.7-1l-.4-2.6h-3l-.4 2.6a7 7 0 0 0-1.7 1l-2.4-1-1.5 2.6L5.1 11a7 7 0 0 0 0 2l-2.1 1.6 1.5 2.6 2.4-1a7 7 0 0 0 1.7 1l.4 2.6h3l.4-2.6a7 7 0 0 0 1.7-1l2.4 1 1.5-2.6L18.9 13a7 7 0 0 0 .1-1z" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z" />
      <path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8.8-2.2z" />
    </>
  ),
  folder: (
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-.9.7-1.6 1.2-1.6 2.6" />
      <path d="M12 17h.01" />
    </>
  ),
  chevronDown: <path d="M6 9l6 6 6-6" />,
  close: (
    <>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </>
  ),
  more: (
    <>
      <circle cx="12" cy="5" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="12" cy="19" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
  back: <path d="M15 6l-6 6 6 6" />,
  keyboard: (
    <>
      <rect x="3" y="7" width="18" height="10" rx="2" />
      <path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M8 14h8" />
    </>
  ),
}

export default function Icon({ name, size = 16, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`icon${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  )
}
