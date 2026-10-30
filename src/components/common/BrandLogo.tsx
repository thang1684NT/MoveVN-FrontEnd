import lightLogo from "../../../Logo/movevn_wordmark_source_light.png";
import darkLogo from "../../../Logo/movevn_horizontal_dark.png";
import { cn } from "@/utils/cn";
import { useId } from "react";

type BrandLogoProps = {
  dark?: boolean;
  className?: string;
};

// Reuse the mobile artwork, with separate viewports so the wordmark can be
// larger relative to the symbol. Source pixels and the custom lettering stay intact.
export default function BrandLogo({ dark = false, className }: BrandLogoProps) {
  const id = useId();
  const artwork = dark
    ? { src: darkLogo, width: 1774, height: 887, symbol: "77 257 474 320", word: "591 344 1105 131" }
    : { src: lightLogo, width: 2172, height: 724, symbol: "64 158 631 416", word: "711 276 1422 194" };
  const [symbolX, symbolY, symbolWidth, symbolHeight] = artwork.symbol.split(" ").map(Number);
  const [wordX, wordY, wordWidth, wordHeight] = artwork.word.split(" ").map(Number);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="MoveVN"
      viewBox="0 0 286 56"
      width="286"
      height="56"
      focusable="false"
      className={cn("block h-auto w-[136px] shrink-0 sm:w-[160px]", className)}
    >
      <defs>
        <clipPath id={`${id}-symbol`}><rect x={symbolX} y={symbolY} width={symbolWidth} height={symbolHeight} /></clipPath>
        <clipPath id={`${id}-word`}><rect x={wordX} y={wordY} width={wordWidth} height={wordHeight} /></clipPath>
      </defs>
      <svg x="0" y="4" width="64" height="48" viewBox={artwork.symbol} preserveAspectRatio="xMidYMid meet" overflow="hidden" aria-hidden="true">
        <g clipPath={`url(#${id}-symbol)`}><image href={artwork.src} width={artwork.width} height={artwork.height} /></g>
      </svg>
      <svg x="76" y="0" width="210" height="56" viewBox={artwork.word} preserveAspectRatio="xMidYMid meet" overflow="hidden" aria-hidden="true">
        <g clipPath={`url(#${id}-word)`}><image href={artwork.src} width={artwork.width} height={artwork.height} /></g>
      </svg>
    </svg>
  );
}
