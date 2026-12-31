/** Decorative landscape. The two mirrored halves keep the balloon seams aligned. */
export function HeroScene() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 720 660"
      preserveAspectRatio="none"
      className="pointer-events-none relative -z-10 ml-auto -mt-10 w-full max-w-lg lg:absolute lg:bottom-0 lg:right-0 lg:mt-0 lg:max-h-full lg:max-w-none lg:w-1/2 lg:h-[min(46vw,43rem)]"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--background)" />
          <stop offset="1" stopColor="#ffdea0" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="var(--background)" />
          <stop offset="1" stopColor="var(--background)" stopOpacity="0" />
        </linearGradient>
        <path id="pine" d="M0 0l-10 30 5-3-11 25 8-4-13 28H21L8 48l8 4-11-25 5 3Z" />
        <g id="canopy">
          <path fill="#bd462b" d="M0 0C-102 0-138 89-85 166L-22 246H0Z" />
          <path fill="#ffcd65" d="M0 0C-77 0-99 90-62 166L-16 246H0Z" />
          <path fill="#e86938" d="M0 0C-46 0-59 90-36 166L-10 246H0Z" />
          <path fill="#fff1cd" d="M0 0C-16 0-21 90-12 166L-3 246H0Z" />
        </g>
      </defs>
      <path fill="url(#sky)" d="M0 0H720V660H0Z" />
      <circle cx="510" cy="340" r="178" fill="#ffcd65" />
      <path fill="#fff9eb" d="M60 266q30-14 66-13 39-58 84-4 43-1 66 17ZM467 150q20-11 53-12 31-48 75-3 29-2 66 15Z" />
      <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
        <path d="M145 176q13-2 21 9 3-12 17-16M198 142q9-1 15 6 4-9 13-10M529 249q14-4 25 8 4-14 20-18" />
      </g>
      <g transform="translate(350 73)">
        <use href="#canopy" />
        <use href="#canopy" transform="scale(-1 1)" />
        <path d="M-19 242l8 26h22l8-26" fill="none" stroke="currentColor" strokeWidth="3" />
        <path fill="currentColor" d="M-22 241h44v7h-44ZM-14 265h28l-3 18h-22Z" />
      </g>
      <path fill="#d9ab71" d="M0 480L160 325l53 42 25-12 152 101 118-91 45 12 97-83 70 54V660H0Z" />
      <path fill="#91aa90" d="M0 440Q111 329 264 439T531 429L720 321V660H0Z" />
      <path fill="#51877a" d="M0 490Q143 390 320 490C456 559 533 362 720 401V660H0Z" />
      <path fill="#28655c" d="M0 583Q190 427 433 552T720 487V660H0Z" />
      <g fill="currentColor">
        {[[487,484,1], [540,411,1.8], [581,451,1.2], [632,339,2.5], [699,365,2]].map(([x,y,k]) => (
          <use key={x} href="#pine" transform={`translate(${x} ${y}) scale(${k})`} />
        ))}
        <path d="M0 637C310 704 440 506 720 506V660H0Z" />
      </g>
      <path fill="url(#mist)" d="M0 0H190V660H0Z" />
    </svg>
  );
}
