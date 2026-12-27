/** Morning over hills, trees and a river. An ordinary landscape: it stands for no community. */
function Landscape({ className = "" }) {
  const tree = (x, y, s, fill) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><rect x="-3" y="0" width="6" height="26" rx="2" fill="#7a4a26" /><ellipse cx="0" cy="-14" rx="21" ry="25" fill={fill} /><ellipse cx="11" cy="-4" rx="14" ry="15" fill={fill} opacity=".85" /></g>;
  return (
    <svg viewBox="0 0 1200 560" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd9a0" /><stop offset=".55" stopColor="#ffc2b0" /><stop offset="1" stopColor="#ffe9c9" /></linearGradient>
        <linearGradient id="river" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8fdbe6" /><stop offset="1" stopColor="#3aa6b8" /></linearGradient>
      </defs>
      <rect width="1200" height="560" fill="url(#sky)" />
      <circle cx="760" cy="170" r="120" fill="#fff0c2" opacity=".6" /><circle cx="760" cy="170" r="74" fill="#ffb52e" />
      <path d="M0 330 170 190l130 110 150-160 190 190 160-130 170 150 120-90 110 80v230H0z" fill="#8a6fc0" opacity=".55" />
      <path d="M0 380c160-90 300-80 440-20s290 60 420-10 240-50 340 0v210H0z" fill="#3f9a6b" />
      <path d="M0 450c190-70 380-40 560 0s430 40 640-30v140H0z" fill="#2b7d4b" />
      <path d="M560 372c30 40-60 60-30 100s150 40 120 88H380c60-40 110-60 90-98s70-50 90-90z" fill="url(#river)" />
      {[[70, 400, 1.5, "#1f6b3c"], [150, 430, 1.150, "#3b8f4e"], [1130, 390, 1.5, "#1f6b3c"], [1050, 420, 1.1, "#4aa35a"], [720, 408, .9, "#1f6b3c"]].map(([x, y, s, f]) => tree(x, y, s, f))}
      {[[90, 500, "#f7b32b"], [210, 520, "#e8467c"], [300, 505, "#fff"], [780, 512, "#e8467c"], [880, 530, "#f7b32b"], [980, 508, "#fff"], [1110, 520, "#e8467c"]].map(([x, y, f]) => <circle key={x} cx={x} cy={y} r="7" fill={f} />)}
      <path d="M520 110q12-12 24 0 12-12 24 0M600 80q9-9 18 0 9-9 18 0" fill="none" stroke="#6a4a7a" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
export default Landscape;
