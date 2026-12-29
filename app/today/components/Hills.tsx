export function Hills() {
  return (
    <svg
      aria-hidden="true"
      className="hills"
      viewBox="128 24 272 136"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--land0)" />
          <stop offset=".7" stopColor="var(--land1)" />
        </linearGradient>

        <path
          id="fir"
          d="M0 0l-3 10 1-1-4 10 3-2-5 12 7-2v6h2v-6l7 2-5-12 3 2-4-10 1 1Z"
        />
      </defs>
      <rect width="400" height="160" fill="url(#sky)" />
      <path fill="var(--land2)" d="M100 55L170 90 194 76 252 112V160H100Z" />
      <path fill="var(--land3)" d="M100 72L178 112 200 106 260 160H100Z" />
      <path fill="var(--land4)" d="M100 88L159 127 240 160H100Z" />
      <circle cx="325" cy="68" r="30" fill="var(--land5)" />
      <path
        fill="var(--land2)"
        d="M130 160L265 80 280 87 309 70 333 87 375 56 400 73V160"
      />
      <path
        fill="var(--land6)"
        d="M130 160L240 86 267 93 305 111 357 83 400 74V160"
      />
      <path fill="var(--land3)" d="M140 160Q265 140 308 120T400 88V160" />
      <path fill="var(--land4)" d="M208 160Q361 137 400 102V160" />
      {Array.from({ length: 34 }, (_, i) => (
        <use
          key={i}
          href="#fir"
          transform={`translate(${265 + 4 * i} ${151 - i * 1.1 - (i % 5) * 3 - i * 0.55}) scale(${0.28 + i * 0.018})`}
          fill="var(--land4)"
        />
      ))}
      <path fill="var(--land7)" d="M287 160Q373 138 400 121V160" />
      {[355, 365, 376, 391, 399].map((x, i) => (
        <use
          key={x}
          href="#fir"
          transform={`translate(${x} ${128 - i * 13}) scale(${0.8 + i * 0.32})`}
          fill="var(--land7)"
        />
      ))}
      <path
        d="M265 47q5-2 8 3 2-6 8-6m-3-13q4-1 6 2 2-4 6-4m-38 30q4 0 6 3 1-4 5-5"
        stroke="var(--land8)"
        fill="none"
        strokeWidth="1.6"
      />
    </svg>
  );
}
