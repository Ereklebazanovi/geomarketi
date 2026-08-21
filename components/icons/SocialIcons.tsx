/**
 * სოციალური ქსელების ნიშნები.
 *
 * lucide-react-ს (v1) ბრენდის იკონები აღარ აქვს — სავაჭრო ნიშნების გამო
 * ამოიღეს. ამიტომ inline SVG: დამატებითი პაკეტი და ქსელური მოთხოვნა არ გვჭირდება.
 */

type IconProps = { className?: string };

export function FacebookIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M14 8.5V7c0-.8.2-1.2 1.4-1.2H17V3h-2.6C11.5 3 10.5 4.4 10.5 6.8v1.7H9V11h1.5v10H14V11h2.3l.3-2.5H14Z" />
    </svg>
  );
}

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function YoutubeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8C22 15.2 22 12 22 12s0-3.2-.4-4.8ZM10 15V9l5.2 3L10 15Z" />
    </svg>
  );
}

export function TiktokIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M16.5 3c.4 1.9 1.6 3.3 3.5 3.6v2.6c-1.3.1-2.5-.2-3.6-.9v5.6a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v2.7a2.9 2.9 0 1 0 2 2.8V3h2.8Z" />
    </svg>
  );
}

/**
 * Viber.
 *
 * გამარტივებული ნიშანი: ყურმილი საუბრის ბუშტში. დანარჩენების მსგავსად
 * inline-ია, რომ ბრენდის იკონების ცალკე პაკეტი არ დაგვჭირდეს.
 */
export function ViberIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 2C7.03 2 3 5.58 3 10c0 2.4 1.2 4.55 3.1 6.02V21l3.2-2.1c.87.18 1.77.28 2.7.28 4.97 0 9-3.58 9-8s-4.03-8-9-8Zm-2.6 4.3c.2-.05.42 0 .56.16.2.24.62.83.83 1.16.15.24.13.5-.03.7-.13.16-.32.34-.45.5-.1.1-.13.22-.06.36.4.83 1.32 1.7 2.2 2.1.14.06.27.04.37-.07.15-.15.32-.35.47-.49.2-.17.45-.19.68-.05.36.22.9.6 1.16.79.2.15.25.36.2.56-.16.6-.9 1.14-1.55 1.14-1.8 0-4.9-3-4.9-4.9 0-.63.5-1.35 1.1-1.55.14-.05.26-.09.42-.11Z" />
    </svg>
  );
}
