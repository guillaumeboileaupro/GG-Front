export type WeatherIconKey =
  | "clear"
  | "clear-night"
  | "partly-cloudy"
  | "partly-cloudy-night"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "thunderstorm";

export const WEATHER_ICON_SVG: Record<WeatherIconKey, string> = {
  clear: `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <defs>
    <linearGradient id="sun" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="var(--weather-sun-start)"/>
      <stop offset="1" stop-color="var(--weather-sun-end)"/>
    </linearGradient>
  </defs>
  <circle cx="32" cy="32" r="12" fill="url(#sun)"/>
  <g stroke="var(--weather-lightning)" stroke-width="3" stroke-linecap="round">
    <path d="M32 6v8"/>
    <path d="M32 50v8"/>
    <path d="M6 32h8"/>
    <path d="M50 32h8"/>
    <path d="M12 12l6 6"/>
    <path d="M46 46l6 6"/>
    <path d="M52 12l-6 6"/>
    <path d="M18 46l-6 6"/>
  </g>
</svg>`,
  "clear-night": `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <defs>
    <linearGradient id="moon" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="var(--weather-moon-start)"/>
      <stop offset="1" stop-color="var(--weather-moon-end)"/>
    </linearGradient>
  </defs>
  <path d="M42 10a20 20 0 1 0 12 36 18 18 0 1 1-12-36z" fill="url(#moon)"/>
  <circle cx="46" cy="20" r="2" fill="var(--weather-moon-start)"/>
</svg>`,
  "partly-cloudy": `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <defs>
    <linearGradient id="sun-pc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="var(--weather-sun-start)"/>
      <stop offset="1" stop-color="var(--weather-sun-end)"/>
    </linearGradient>
  </defs>
  <circle cx="24" cy="24" r="10" fill="url(#sun-pc)"/>
  <path d="M22 46h22a10 10 0 0 0 0-20 14 14 0 0 0-27 4A9 9 0 0 0 22 46z" fill="var(--weather-cloud)"/>
</svg>`,
  "partly-cloudy-night": `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <defs>
    <linearGradient id="moon-pc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="var(--weather-moon-start)"/>
      <stop offset="1" stop-color="var(--weather-moon-end)"/>
    </linearGradient>
  </defs>
  <path d="M28 14a14 14 0 1 0 8 26 12 12 0 1 1-8-26z" fill="url(#moon-pc)"/>
  <path d="M24 46h22a10 10 0 0 0 0-20 14 14 0 0 0-27 4A9 9 0 0 0 24 46z" fill="var(--weather-cloud)"/>
</svg>`,
  cloudy: `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M18 46h30a12 12 0 0 0 0-24 18 18 0 0 0-34 6A10 10 0 0 0 18 46z" fill="var(--weather-cloud)"/>
</svg>`,
  fog: `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M16 30h32" stroke="var(--weather-fog)" stroke-width="4" stroke-linecap="round"/>
  <path d="M12 38h40" stroke="var(--weather-fog)" stroke-width="4" stroke-linecap="round"/>
  <path d="M20 46h24" stroke="var(--weather-fog)" stroke-width="4" stroke-linecap="round"/>
</svg>`,
  drizzle: `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M20 38h24a10 10 0 0 0 0-20 14 14 0 0 0-27 4A9 9 0 0 0 20 38z" fill="var(--weather-cloud)"/>
  <g stroke="var(--weather-rain)" stroke-width="3" stroke-linecap="round">
    <path d="M26 44v6"/>
    <path d="M34 44v6"/>
    <path d="M42 44v6"/>
  </g>
</svg>`,
  rain: `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M18 36h30a12 12 0 0 0 0-24 18 18 0 0 0-34 6A10 10 0 0 0 18 36z" fill="var(--weather-cloud)"/>
  <g stroke="var(--weather-rain)" stroke-width="3" stroke-linecap="round">
    <path d="M24 42l-4 8"/>
    <path d="M34 42l-4 8"/>
    <path d="M44 42l-4 8"/>
  </g>
</svg>`,
  snow: `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M18 36h30a12 12 0 0 0 0-24 18 18 0 0 0-34 6A10 10 0 0 0 18 36z" fill="var(--weather-cloud)"/>
  <g stroke="var(--weather-snow)" stroke-width="2" stroke-linecap="round">
    <path d="M26 44v6"/>
    <path d="M34 44v6"/>
    <path d="M42 44v6"/>
    <path d="M24 46h4"/>
    <path d="M32 46h4"/>
    <path d="M40 46h4"/>
  </g>
</svg>`,
  thunderstorm: `
<svg viewBox="0 0 64 64" aria-hidden="true">
  <path d="M18 34h30a12 12 0 0 0 0-24 18 18 0 0 0-34 6A10 10 0 0 0 18 34z" fill="var(--weather-cloud)"/>
  <path d="M28 38l-6 12h6l-4 10 12-16h-6l4-6z" fill="var(--weather-lightning)"/>
  <g stroke="var(--weather-rain)" stroke-width="3" stroke-linecap="round">
    <path d="M44 40l-3 6"/>
  </g>
</svg>`
};
