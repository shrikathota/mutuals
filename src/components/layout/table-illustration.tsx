const seats = [
  { x: 220, y: 52, skin: "#9d5d40", hair: "#2f2925", shirt: "#798e73", cut: 0 },
  { x: 349, y: 118, skin: "#e5ac7d", hair: "#584032", shirt: "#c97958", cut: 1 },
  { x: 349, y: 249, skin: "#b87850", hair: "#332925", shirt: "#e6b86a", cut: 2 },
  { x: 220, y: 315, skin: "#e6ae88", hair: "#85482f", shirt: "#739080", cut: 0 },
  { x: 91, y: 249, skin: "#88503a", hair: "#282623", shirt: "#be7755", cut: 1 },
  { x: 91, y: 118, skin: "#ca8a63", hair: "#38302a", shirt: "#e6b86a", cut: 2 },
];

export function TableIllustration() {
  return <svg viewBox="0 0 440 369" className="mx-auto block w-full max-w-lg" role="img" aria-labelledby="table-art-title">
    <title id="table-art-title">Six people around a table, linked by coffee, books, and the outdoors</title>
    <defs>
      <pattern id="paper-dots" width="13" height="13" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.7" fill="#263d32" opacity=".16" />
      </pattern>
      <clipPath id="portrait-clip"><circle r="34" /></clipPath>
    </defs>
    <ellipse cx="220" cy="184" rx="193" ry="165" fill="url(#paper-dots)" />
    <ellipse cx="220" cy="184" rx="149" ry="132" fill="none" stroke="#8b9a89" strokeWidth="1.2" strokeDasharray="3 5" />
    <circle cx="220" cy="184" r="91" fill="#a0644c" opacity=".12" transform="translate(0 7)" />
    <circle cx="220" cy="184" r="91" fill="#e5b986" stroke="#ae7857" strokeWidth="1.2" />
    <circle cx="220" cy="184" r="80" fill="none" stroke="#aa7959" strokeWidth="1" opacity=".55" />
    <path d="M158 178c9-27 39-46 72-46m-67 83c14 27 40 37 70 36m15-117c20 6 35 17 44 39"
      stroke="#a86e51" strokeWidth="1.15" fill="none" opacity=".53" strokeLinecap="round" />
    <g transform="translate(183 160) rotate(-12)">
      <circle r="17" fill="#fcf2dc" stroke="#845b47" />
      <path d="M-9-5h15v8a7 7 0 0 1-15 0zm15 1h4a3 3 0 0 1 0 6H6" fill="none" stroke="#74442f" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M-5-3h8" stroke="#74442f" strokeWidth="2" />
    </g>
    <g transform="translate(246 165) rotate(13)">
      <rect x="-15" y="-17" width="29" height="34" rx="3" fill="#385549" />
      <path d="M-10-12v24m5-19h13m-13 5h10" fill="none" stroke="#f8e7c9" strokeWidth="1.5" />
    </g>
    <g transform="translate(220 217) rotate(-6)">
      <path d="M-19 10-5-10 3 0l8-13 11 23z" fill="#748a72" stroke="#3e5d4a" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="m8-8 3 3 3-3" fill="none" stroke="#f8e7c9" />
      <circle cx="-13" cy="-13" r="3" fill="#a55d40" />
    </g>
    {seats.map(({ x, y, skin, hair, shirt, cut }, index) => <g key={x + ":" + y} transform={`translate(${x} ${y})`}>
      <circle r="37" fill="#f9f2df" stroke="#a3aa93" />
      <g clipPath="url(#portrait-clip)">
        <circle r="34" fill={index % 2 === 0 ? "#e6e7d4" : "#f0dec1"} />
        <path d="M-32 35C-27 12 25 12 32 35z" fill={shirt} />
        <path d="M-7 4h14v13c-4 6-10 6-14 0z" fill={skin} />
        {cut === 1 && <path d="M-17-10q0-18 17-18 19 0 19 20v23h-8V1h-23v15h-6z" fill={hair} />}
        <ellipse cy="-5" rx="13" ry="16" fill={skin} />
        <path d={cut === 2 ? "M-15-6c-4-11 3-19 11-19 6-4 17 0 20 7 2 4-1 12-3 13l-1-11c-7 3-15 0-19-3l-5 12z"
          : "M-14-6c-6-13 3-22 15-22 11 0 18 9 14 20l-4-9C5-11-5-13-9-15z"} fill={hair} />
        <path d="M-6-5h.6m11.4 0h.6M-3 3q3 3 6 0" fill="none" stroke="#483128" strokeWidth="1.45" strokeLinecap="round" />
        {index % 3 === 2 && <path d="M-10-6h8v5h-8zm12 0h8v5H2zm-4 2h4" fill="none" stroke="#3a3427" strokeWidth="1" />}
      </g>
    </g>)}
    <path d="M61 180h12m-6-6v12m300-6h12m-6-6v12" stroke="#b16a4e" strokeWidth="1.3" strokeLinecap="round" />
  </svg>;
}
