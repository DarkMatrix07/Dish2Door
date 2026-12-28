import { Coffee, Cookie, Croissant, CupSoda, IceCreamCone, Pizza, Salad, Sandwich, Soup, UtensilsCrossed } from "lucide-react";

// Positions are fixed, not random, so the server and the phone draw the same picture.
const FOOD = [
  { Icon: Pizza, left: "4%", top: "14%", size: 54, seconds: 17, turn: 14 },
  { Icon: CupSoda, left: "86%", top: "10%", size: 46, seconds: 21, turn: -12 },
  { Icon: Soup, left: "72%", top: "34%", size: 58, seconds: 19, turn: 10 },
  { Icon: Sandwich, left: "10%", top: "44%", size: 48, seconds: 23, turn: -14 },
  { Icon: IceCreamCone, left: "90%", top: "58%", size: 50, seconds: 18, turn: 16 },
  { Icon: Coffee, left: "46%", top: "24%", size: 38, seconds: 25, turn: -10 },
  { Icon: Croissant, left: "30%", top: "70%", size: 52, seconds: 20, turn: 12 },
  { Icon: Salad, left: "62%", top: "82%", size: 54, seconds: 22, turn: -12 },
  { Icon: Cookie, left: "3%", top: "88%", size: 42, seconds: 16, turn: 18 },
  { Icon: UtensilsCrossed, left: "80%", top: "96%", size: 44, seconds: 24, turn: -16 }
];

// The moving background behind every customer page: slow warm glows with food drifting
// over them. It lives in the layout, so it keeps going while pages change in front of it.
export function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <span className="glow glow-a" />
      <span className="glow glow-b" />
      <span className="glow glow-c" />
      <div className="parallax absolute inset-x-0 top-0 h-[120%]">
        {FOOD.map(({ Icon, left, top, size, seconds, turn }, index) => (
          <span key={left + top} className="float absolute text-brand/[0.13]" style={{ left, top, animationDuration: `${seconds}s`, animationDelay: `${-index * 3}s`, "--turn": `${turn}deg` } as React.CSSProperties}>
            <Icon size={size} strokeWidth={1.5} />
          </span>
        ))}
      </div>
    </div>
  );
}
