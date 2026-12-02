import type { SVGProps } from "react";
import "./ScooterLoading.css";

/** Scalable, decorative artwork shared by page loaders and inline loading icons. */
export default function ScooterIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} className={["scooter-illustration", props.className].filter(Boolean).join(" ")} viewBox="0 0 300 220" aria-hidden="true" focusable="false">
      <g className="scooter-illustration__wind" fill="var(--scooter-loader-wind)">
        <rect x="48" y="92" width="24" height="2" rx="1" />
        <rect x="33" y="120" width="34" height="2" rx="1" />
        <rect x="40" y="146" width="19" height="2" rx="1" />
      </g>
      <ellipse cx="150" cy="198" rx="90" ry="3" fill="var(--scooter-loader-shadow)" />
      <g className="scooter-illustration__ride">
        <g transform="translate(35 24)">
          {[62, 186].map(cx => (
            <g key={cx} transform={`translate(${cx} 152)`}>
              <circle r="19" fill="var(--scooter-loader-dark)" />
              <circle r="11.5" fill="#91849f" stroke="#c7bdd8" strokeWidth="3" />
              <g className="scooter-illustration__wheel" stroke="#ded6e9" strokeWidth="2.5">
                <path d="M0-10V10M-9-5L9 5M-9 5L9-5" />
              </g>
              <circle r="3.5" fill="#e6e0ee" />
            </g>
          ))}
          <path d="M31 136Q31 110 59 110H95Q108 110 108 124V130Q108 148 88 148H42Q31 148 31 136Z" fill="var(--scooter-loader-purple)" />
          <rect x="45" y="117" width="31" height="3" rx="1.5" fill="#ffffff60" />
          <rect x="29" y="119" width="6" height="10" rx="3" fill="#ffa8b4" />
          <rect x="42" y="102" width="68" height="11" rx="5.5" fill="var(--scooter-loader-dark)" />
          <rect x="89" y="140" width="78" height="10" rx="5" fill="var(--scooter-loader-purple)" />
          <rect x="100" y="139" width="55" height="4" rx="2" fill="var(--scooter-loader-dark)" />
          <g className="scooter-illustration__rider">
            <path className="scooter-illustration__scarf" d="M66 46L110 48V56L79 58L81 52Z" fill="#d1a6ff" />
            <rect x="111" y="41" width="13" height="15" rx="5" fill="#edb08d" transform="rotate(8 117 48)" />
            <rect x="86" y="49" width="39" height="53" rx="15" fill="var(--scooter-loader-jacket)" transform="rotate(14 105 75)" />
            <path d="M94 65L87 94" fill="none" stroke="#ffffff46" strokeWidth="2" strokeLinecap="round" />
            <rect x="91" y="94" width="44" height="17" rx="8.5" fill="var(--scooter-loader-dark)" transform="rotate(18 113 102)" />
            <rect x="121" y="103" width="15" height="35" rx="7" fill="var(--scooter-loader-dark)" transform="rotate(-7 128 120)" />
            <path d="M128 132H137Q149 132 151 139V142H123V137Q123 132 128 132Z" fill="#ede7f7" />
            <path d="M123 140H151" stroke="#b5a4ce" strokeWidth="3" />
            <g className="scooter-illustration__head">
              <rect x="111" y="15" width="32" height="33" rx="15" fill="#ffc8a6" transform="rotate(-5 127 31)" />
              <ellipse className="scooter-illustration__eye" cx="134" cy="27" rx="2" ry="2.5" fill="#4a3544" />
              <ellipse cx="135" cy="35" rx="4.5" ry="2.5" fill="#f2949b" opacity=".7" />
              <path d="M126 38Q130 42 135 37" fill="none" stroke="#aa5e62" strokeWidth="2" strokeLinecap="round" />
              <path d="M100 27Q100 2 124 2Q147 2 147 24H130L122 34H110Q100 34 100 27Z" fill="var(--scooter-loader-purple)" />
              <path d="M110 13Q117 7 128 9" fill="none" stroke="#ffffff40" strokeWidth="6" strokeLinecap="round" />
              <rect x="127" y="21" width="23" height="5" rx="2.5" fill="var(--scooter-loader-deep)" />
              <circle cx="115" cy="32" r="6" fill="var(--scooter-loader-jacket)" stroke="var(--scooter-loader-purple)" strokeWidth="3" />
            </g>
            <rect x="104" y="46" width="23" height="9" rx="4.5" fill="#d1a6ff" transform="rotate(-9 115 50)" />
            <rect x="108" y="57" width="35" height="16" rx="8" fill="var(--scooter-loader-sleeve)" transform="rotate(31 125 65)" />
            <rect x="132" y="73" width="29" height="11" rx="5.5" fill="var(--scooter-loader-jacket)" transform="rotate(-7 146 78)" />
            <rect x="153" y="72" width="6" height="11" rx="2" fill="#e4ceff" transform="rotate(-7 156 77)" />
            <rect x="158" y="73" width="11" height="10" rx="5" fill="#ffc8a6" />
          </g>
          <rect x="170" y="77" width="7" height="34" rx="3.5" fill="var(--scooter-loader-purple)" transform="rotate(-17 173 94)" />
          <rect x="162" y="98" width="24" height="47" rx="9" fill="var(--scooter-loader-purple)" transform="rotate(-15 174 121)" />
          <path d="M172 106L178 129" stroke="#ffffff5c" strokeWidth="3" strokeLinecap="round" />
          <path d="M164 140Q173 123 193 133Q204 135 208 143" fill="none" stroke="var(--scooter-loader-purple)" strokeWidth="7" />
          <rect x="157" y="78" width="24" height="6" rx="3" fill="var(--scooter-loader-dark)" />
          <rect x="174" y="80" width="12" height="12" rx="5" fill="#fff4cf" stroke="var(--scooter-loader-sleeve)" strokeWidth="3" />
          <path d="M171 79L176 61" stroke="var(--scooter-loader-dark)" strokeWidth="3" strokeLinecap="round" />
          <rect x="167" y="53" width="14" height="9" rx="4.5" fill="var(--scooter-loader-jacket)" stroke="var(--scooter-loader-dark)" strokeWidth="2" />
        </g>
      </g>
      <svg x="15" y="198" width="270" height="18" overflow="hidden">
        <path d="M0 .5H270" stroke="var(--scooter-loader-road)" />
        <path className="scooter-illustration__road" d="M-56 11H326" stroke="var(--scooter-loader-road)" strokeWidth="2" strokeDasharray="22 34" />
      </svg>
    </svg>
  );
}
