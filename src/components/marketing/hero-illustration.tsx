import { cn } from "@/lib/utils";

/**
 * Animated isometric illustration for the right side of the home hero: a person on a floating
 * platform approving a candidate card, with a resume, a second profile card and leaves around them.
 *
 * Decorative only, so it is hidden from assistive technology. Colours come from the theme tokens.
 * Motion is CSS only (keyframes in globals.css) and stops under prefers-reduced-motion.
 *
 * Each animated part sits in its own <g>: the outer <g> positions it with an SVG transform and the
 * inner <g> carries the CSS animation, because a CSS transform would replace the SVG one.
 */

/** Makes transform-origin relative to the element's own box, so rotations pivot where expected. */
const ownBox = "[transform-box:fill-box]";

const LEAF = "M0 0 C45 -42 105 -46 150 -18 C102 14 44 20 0 0 Z";
const LEAF_RIB = "M8 -2 C55 -13 100 -19 140 -17";

function Leaf({
  transform,
  fill,
  delay,
}: {
  transform: string;
  fill: string;
  delay: string;
}) {
  return (
    <g transform={transform}>
      <g className={cn("origin-left animate-hero-sway", ownBox, delay)}>
        <path d={LEAF} className={fill} />
        <path d={LEAF_RIB} className="fill-none stroke-surface-raised/40" strokeWidth={2} strokeLinecap="round" />
      </g>
    </g>
  );
}

function TextLine({ x, y, width, delay, className }: { x: number; y: number; width: number; delay?: string; className: string }) {
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={5}
      rx={2.5}
      className={cn("origin-left animate-hero-line", ownBox, delay, className)}
    />
  );
}

export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 460"
      aria-hidden="true"
      focusable="false"
      className={cn("h-auto w-full", className)}
    >
      {/* Soft backdrop */}
      <circle cx={250} cy={250} r={195} className="fill-surface-muted/70" />

      {/* Back profile card, top right */}
      <g transform="translate(300 64)">
        <g className="animate-hero-float [animation-delay:-3s]">
          <rect x={6} y={6} width={140} height={62} rx={18} className="fill-border" />
          <rect width={140} height={62} rx={18} className="fill-surface-raised stroke-border" strokeWidth={1.5} />
          <TextLine x={18} y={20} width={60} delay="[animation-delay:-1s]" className="fill-border" />
          <TextLine x={18} y={33} width={40} delay="[animation-delay:-2s]" className="fill-border" />
          <circle cx={108} cy={31} r={18} className="fill-brand-navy" />
          <circle cx={108} cy={26} r={6} className="fill-gold" />
          <path d="M97 42 C99 34 117 34 119 42" className="fill-gold" />
        </g>
      </g>

      {/* Leaves behind the platform */}
      <Leaf transform="translate(200 362) rotate(-175) scale(1.1)" fill="fill-brand-navy" delay="[animation-delay:-1s]" />
      <Leaf transform="translate(188 332) rotate(-148)" fill="fill-terracotta" delay="[animation-delay:-4s]" />
      <Leaf transform="translate(286 322) rotate(-58) scale(0.8)" fill="fill-brand-navy" delay="[animation-delay:-2.5s]" />
      <Leaf transform="translate(292 352) rotate(-14) scale(1.05)" fill="fill-gold" delay="[animation-delay:-6s]" />

      {/* Resume document, left */}
      <g transform="translate(104 138)">
        <g className="animate-hero-float [animation-delay:-1s]">
          <rect x={7} y={7} width={104} height={150} rx={10} className="fill-border" />
          <rect width={104} height={150} rx={10} className="fill-surface-raised stroke-border" strokeWidth={1.5} />
          <TextLine x={16} y={20} width={62} className="fill-border" />
          <TextLine x={16} y={33} width={72} delay="[animation-delay:-0.8s]" className="fill-border" />
          <TextLine x={16} y={46} width={50} delay="[animation-delay:-1.6s]" className="fill-border" />
          <TextLine x={16} y={59} width={66} delay="[animation-delay:-2.4s]" className="fill-border" />
          <circle cx={36} cy={112} r={18} className="fill-none stroke-surface-muted" strokeWidth={8} />
          <circle
            cx={36}
            cy={112}
            r={18}
            transform="rotate(-90 36 112)"
            strokeDasharray="113.1"
            strokeLinecap="round"
            className="animate-hero-donut fill-none stroke-terracotta"
            strokeWidth={8}
          />
          <rect x={64} y={102} width={26} height={4} rx={2} className="fill-brand-navy" />
          <rect x={64} y={110} width={20} height={4} rx={2} className="fill-brand-navy" />
          <rect x={64} y={118} width={24} height={4} rx={2} className="fill-brand-navy" />
        </g>
      </g>

      {/* Platform and person bob together */}
      <g className="animate-hero-bob">
        {/* Lower ghost layer */}
        <polygon points="240,328 352,384 240,440 128,384" className="fill-surface-muted stroke-border" strokeWidth={1.5} strokeLinejoin="round" />
        {/* Platform sides */}
        <polygon points="128,338 240,394 240,412 128,356" className="fill-border" strokeLinejoin="round" />
        <polygon points="240,394 352,338 352,356 240,412" className="fill-surface-muted" strokeLinejoin="round" />
        {/* Platform top */}
        <polygon points="240,282 352,338 240,394 128,338" className="fill-surface-raised stroke-border" strokeWidth={1.5} strokeLinejoin="round" />
        <ellipse cx={234} cy={340} rx={34} ry={17} className="fill-surface-muted" />

        {/* Person, seen from behind */}
        <rect x={222} y={290} width={9} height={50} rx={4} className="fill-foreground-muted" />
        <rect x={235} y={290} width={9} height={50} rx={4} className="fill-foreground-muted" />
        <ellipse cx={226} cy={341} rx={8} ry={4} className="fill-brand-navy" />
        <ellipse cx={240} cy={341} rx={8} ry={4} className="fill-brand-navy" />
        <rect x={216} y={238} width={34} height={58} rx={11} className="fill-brand-navy" />
        <path d="M226 238 L233 250 L240 238 Z" className="fill-surface-raised" />
        <rect x={228} y={228} width={10} height={12} rx={4} className="fill-foreground-muted" />
        <circle cx={233} cy={220} r={13} className="fill-brand-navy" />
        <path
          d="M246 250 C262 250 276 244 290 237"
          className="fill-none stroke-brand-navy"
          strokeWidth={9}
          strokeLinecap="round"
        />
      </g>

      {/* Front profile card the person is approving */}
      <g transform="translate(236 146)">
        <g className="animate-hero-float [animation-delay:-2s]">
          <rect x={7} y={7} width={150} height={66} rx={18} className="fill-brand-navy" />
          <rect width={150} height={66} rx={18} className="fill-terracotta" />
          <TextLine x={18} y={20} width={64} delay="[animation-delay:-0.5s]" className="fill-surface-raised" />
          <TextLine x={18} y={33} width={44} delay="[animation-delay:-1.5s]" className="fill-surface-raised/80" />
          <circle cx={118} cy={33} r={21} className="fill-brand-navy" />
          <circle cx={118} cy={28} r={7} className="fill-surface-raised" />
          <path d="M106 45 C108 36 128 36 130 45" className="fill-surface-raised" />
        </g>
      </g>

      {/* Approve button, with a pulse */}
      <g transform="translate(298 236)">
        <g className="animate-hero-bob">
          <circle r={13} className={cn("origin-center animate-hero-ping fill-none stroke-success", ownBox)} strokeWidth={3} />
          <circle r={13} className="fill-success" />
          <path d="M-5 0 L-1.5 4 L5.5 -4" className="fill-none stroke-surface-raised" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}
