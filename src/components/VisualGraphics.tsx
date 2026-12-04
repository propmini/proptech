import type { BriefingStageItem, StageStatus, UserType } from '../types/redevelopment';

/**
 * 1. Hero Banner Right-Side Illustration:
 * Seoul skyline, modern isometric apartment complex, and official notice analysis sheet.
 */
export function HeroSkylineIllustration({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 460 250"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="서울 스카이라인과 현대식 아파트 단지, 고시 문서 분석을 형상화한 건축 일러스트"
      className={className}
    >
      <defs>
        <linearGradient id="heroSkyGlow" x1="0" y1="0" x2="460" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#245B4D" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#12342B" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#0B221C" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="towerFrontA" x1="150" y1="54" x2="150" y2="206" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6EFE8" />
          <stop offset="100%" stopColor="#BFD3C6" />
        </linearGradient>
        <linearGradient id="towerSideA" x1="196" y1="68" x2="232" y2="206" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8AA898" />
          <stop offset="100%" stopColor="#5E8070" />
        </linearGradient>
        <linearGradient id="towerFrontB" x1="86" y1="92" x2="86" y2="212" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DCE7DF" />
          <stop offset="100%" stopColor="#A9C1B3" />
        </linearGradient>
        <linearGradient id="towerSideB" x1="122" y1="104" x2="148" y2="212" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#729483" />
          <stop offset="100%" stopColor="#48695A" />
        </linearGradient>
        <linearGradient id="goldAccent" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E6C983" />
          <stop offset="100%" stopColor="#B8924A" />
        </linearGradient>
        <linearGradient id="docSheet" x1="274" y1="42" x2="420" y2="208" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F9FAF6" />
          <stop offset="100%" stopColor="#E7EFE9" />
        </linearGradient>
      </defs>

      {/* Architectural Backdrop Frame & Subtle Blueprint Grid */}
      <rect x="6" y="6" width="448" height="238" rx="18" fill="url(#heroSkyGlow)" stroke="#F7F7F2" strokeOpacity="0.14" />
      <g stroke="#DCE7DF" strokeOpacity="0.09" strokeWidth="1">
        <line x1="40" y1="20" x2="40" y2="230" />
        <line x1="100" y1="20" x2="100" y2="230" />
        <line x1="160" y1="20" x2="160" y2="230" />
        <line x1="220" y1="20" x2="220" y2="230" />
        <line x1="280" y1="20" x2="280" y2="230" />
        <line x1="340" y1="20" x2="340" y2="230" />
        <line x1="400" y1="20" x2="400" y2="230" />
        <line x1="20" y1="60" x2="440" y2="60" />
        <line x1="20" y1="115" x2="440" y2="115" />
        <line x1="20" y1="170" x2="440" y2="170" />
      </g>

      {/* Distant Seoul Mountain Ridge & N Seoul Tower Silhouette */}
      <path
        d="M22 182 Q78 134 132 152 Q184 166 238 138 Q286 116 340 148 L340 218 L22 218 Z"
        fill="#0D2821"
        fillOpacity="0.65"
      />
      {/* N Seoul Tower */}
      <g opacity="0.68">
        <line x1="252" y1="68" x2="252" y2="136" stroke="#C8DFD1" strokeWidth="2.2" />
        <rect x="245" y="88" width="14" height="8" rx="2" fill="#E6C983" />
        <rect x="248" y="82" width="8" height="6" rx="1.5" fill="#C8DFD1" />
        <line x1="252" y1="54" x2="252" y2="68" stroke="#E6C983" strokeWidth="1.6" />
        <circle cx="252" cy="53" r="2.2" fill="#E6C983" />
      </g>

      {/* Distant Background Skyline Blocks */}
      <g fill="#1F4E42" fillOpacity="0.65">
        <rect x="34" y="138" width="22" height="66" rx="2" />
        <rect x="60" y="122" width="18" height="82" rx="2" />
        <rect x="218" y="128" width="20" height="76" rx="2" />
        <rect x="244" y="142" width="26" height="62" rx="2" />
      </g>

      {/* Isometric Ground Platform & Han River Accent Curve */}
      <polygon points="34,204 168,176 312,208 176,236" fill="#0B231C" stroke="#8AA898" strokeOpacity="0.35" strokeWidth="1.2" />
      <path d="M24 218 C110 202, 184 226, 286 212" stroke="#6FB39C" strokeOpacity="0.4" strokeWidth="2.5" strokeLinecap="round" fill="none" />

      {/* Left-Foreground Isometric Apartment Tower B */}
      <g>
        {/* Top roof */}
        <polygon points="74,98 110,84 140,95 104,109" fill="#F4F8F5" />
        {/* Front face */}
        <polygon points="74,98 104,109 104,204 74,193" fill="url(#towerFrontB)" />
        {/* Side face */}
        <polygon points="104,109 140,95 140,192 104,204" fill="url(#towerSideB)" />
        {/* Windows Front */}
        {[0, 1, 2, 3, 4].map((row) => {
          const y = 114 + row * 16;
          return (
            <g key={`b-win-${row}`}>
              <polygon
                points={`80,${y} 88,${y + 3} 88,${y + 10} 80,${y + 7}`}
                fill={row === 1 || row === 3 ? '#E6C983' : '#255346'}
                fillOpacity={row === 1 || row === 3 ? '0.92' : '0.65'}
              />
              <polygon
                points={`92,${y + 4.5} 99,${y + 7} 99,${y + 14} 92,${y + 11.5}`}
                fill={row === 2 ? '#E6C983' : '#255346'}
                fillOpacity={row === 2 ? '0.92' : '0.65'}
              />
            </g>
          );
        })}
        {/* Side Windows */}
        {[0, 1, 2, 3, 4].map((row) => {
          const y = 115 + row * 16;
          return (
            <polygon
              key={`b-swin-${row}`}
              points={`111,${y} 133,${y - 8} 133,${y - 3} 111,${y + 5}`}
              fill="#173F35"
              fillOpacity="0.45"
            />
          );
        })}
      </g>

      {/* Center-Main Isometric High-Rise Tower A */}
      <g>
        {/* Roof Penthouse */}
        <polygon points="154,50 184,39 208,48 178,59" fill="#E6C983" />
        <polygon points="154,50 178,59 178,66 154,57" fill="#C7A35A" />
        <polygon points="178,59 208,48 208,55 178,66" fill="#9A7938" />

        {/* Main Roof */}
        <polygon points="140,62 184,46 226,62 182,78" fill="#F7F7F2" />
        {/* Front Face */}
        <polygon points="140,62 182,78 182,212 140,196" fill="url(#towerFrontA)" />
        {/* Right Side Face */}
        <polygon points="182,78 226,62 226,196 182,212" fill="url(#towerSideA)" />
        {/* Front Windows Grid */}
        {[0, 1, 2, 3, 4, 5, 6].map((row) => {
          const y = 80 + row * 17;
          return (
            <g key={`a-win-${row}`}>
              <polygon
                points={`147,${y} 158,${y + 4.2} 158,${y + 11.5} 147,${y + 7.3}`}
                fill={row === 0 || row === 3 || row === 5 ? '#E6C983' : '#1B493D'}
                fillOpacity={row === 0 || row === 3 || row === 5 ? '0.95' : '0.7'}
              />
              <polygon
                points={`163,${y + 6.2} 174,${y + 10.4} 174,${y + 17.7} 163,${y + 13.5}`}
                fill={row === 2 || row === 4 ? '#E6C983' : '#1B493D'}
                fillOpacity={row === 2 || row === 4 ? '0.95' : '0.7'}
              />
            </g>
          );
        })}
        {/* Side Architectural Balcony Lines */}
        {[0, 1, 2, 3, 4, 5, 6].map((row) => {
          const y = 86 + row * 17;
          return (
            <polygon
              key={`a-balc-${row}`}
              points={`190,${y} 219,${y - 10.5} 219,${y - 5.5} 190,${y + 5}`}
              fill="#173F35"
              fillOpacity="0.4"
            />
          );
        })}
      </g>

      {/* Low-Rise Community / Park Accent */}
      <g>
        <circle cx="64" cy="196" r="10" fill="#4E8C75" />
        <circle cx="72" cy="200" r="8" fill="#6AA890" />
        <circle cx="235" cy="198" r="9" fill="#4E8C75" />
        <circle cx="244" cy="201" r="7" fill="#7AB79E" />
      </g>

      {/* Connection Callout Line from Tower to Official Notice Document */}
      <path
        d="M204 82 L252 82 L272 98"
        stroke="#E6C983"
        strokeWidth="1.8"
        strokeDasharray="4 3"
        fill="none"
      />
      <circle cx="204" cy="82" r="4" fill="#E6C983" />

      {/* Floating Official Notice & Data Comparison Document Card */}
      <g transform="translate(268, 34)">
        {/* Drop shadow plate */}
        <rect x="6" y="8" width="166" height="178" rx="14" fill="#071914" fillOpacity="0.45" />
        {/* Main sheet */}
        <rect x="0" y="0" width="166" height="178" rx="14" fill="url(#docSheet)" stroke="#C6D8CD" strokeWidth="1.2" />
        {/* Document Header Band */}
        <rect x="0" y="0" width="166" height="34" rx="14" fill="#173F35" />
        <rect x="0" y="20" width="166" height="14" fill="#173F35" />
        <rect x="14" y="11" width="62" height="6" rx="3" fill="#E6C983" />
        <rect x="14" y="21" width="40" height="4" rx="2" fill="#DCE7DF" fillOpacity="0.7" />
        <circle cx="146" cy="17" r="7" fill="#E6C983" />
        <path d="M142.8 17.2L145 19.4L149.4 14.8" stroke="#173F35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

        {/* Document Mini Metric Bars (용적률/세대수 비교 시각화) */}
        <text x="14" y="52" fill="#173F35" fontSize="9.5" fontWeight="700">
          고시 계획 변화 분석
        </text>
        <rect x="14" y="60" width="138" height="48" rx="8" fill="#FFFFFF" stroke="#DCE7DF" />
        {/* Mini Bar Chart */}
        <rect x="26" y="84" width="14" height="16" rx="2" fill="#B8CEC0" />
        <rect x="46" y="76" width="14" height="24" rx="2" fill="#7AA38F" />
        <rect x="66" y="68" width="14" height="32" rx="2" fill="#173F35" />
        {/* Trend Arrow */}
        <path d="M29 79 L53 71 L73 64" stroke="#B8924A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M69 63 L74 64 L72.5 69" stroke="#B8924A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        {/* Right summary lines inside mini chart box */}
        <rect x="92" y="70" width="48" height="5" rx="2.5" fill="#173F35" fillOpacity="0.85" />
        <rect x="92" y="80" width="38" height="4" rx="2" fill="#26332F" fillOpacity="0.35" />
        <rect x="92" y="90" width="44" height="8" rx="4" fill="#DCE7DF" />
        <rect x="97" y="92.5" width="24" height="3" rx="1.5" fill="#173F35" />

        {/* Checklist Lines */}
        {[0, 1, 2].map((idx) => {
          const y = 120 + idx * 17;
          return (
            <g key={`doc-line-${idx}`}>
              <rect x="14" y={y} width="11" height="11" rx="3" fill={idx < 2 ? '#173F35' : '#DCE7DF'} />
              {idx < 2 && (
                <path
                  d={`M16.8 ${y + 5.6} L18.7 ${y + 7.5} L22.2 ${y + 3.6}`}
                  stroke="#F7F7F2"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              <rect
                x="32"
                y={y + 2.5}
                width={idx === 0 ? 112 : idx === 1 ? 94 : 80}
                height="5.5"
                rx="2.75"
                fill="#26332F"
                fillOpacity={idx < 2 ? '0.68' : '0.32'}
              />
            </g>
          );
        })}
      </g>

      {/* Architectural Magnifier / Compass Emblem */}
      <g transform="translate(242, 168)">
        <circle cx="24" cy="24" r="22" fill="#173F35" stroke="url(#goldAccent)" strokeWidth="2.5" />
        <circle cx="24" cy="24" r="14" fill="#0E2A23" stroke="#DCE7DF" strokeOpacity="0.4" strokeWidth="1.2" />
        <path d="M18 24.5 L22.2 28.5 L30.5 19.5" stroke="#E6C983" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/**
 * 2. District Overview Preview Graphic for Search Empty State
 * Visualizes Seoul's 4 major urban renewal quadrants with crisp inline SVG towers and bars.
 */
export function SeoulDistrictOverviewSvg({ className = '' }: { className?: string }) {
  const quadrants = [
    { label: '동남권', sub: '강남·서초·송파', height: 58, color: '#173F35', accent: '#E6C983' },
    { label: '도심·서북권', sub: '용산·마포·은평', height: 48, color: '#245B4D', accent: '#DCE7DF' },
    { label: '동북권', sub: '성동·성북·노원', height: 54, color: '#1E4E42', accent: '#C8A96B' },
    { label: '서남권', sub: '영등포·양천·동작', height: 44, color: '#336B5C', accent: '#DCE7DF' },
  ];

  return (
    <svg
      viewBox="0 0 420 118"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="서울시 4대 권역별 정비사업 추진 구역 요약 그래픽"
      className={className}
    >
      {/* Subtle architectural baseline */}
      <line x1="12" y1="86" x2="408" y2="86" stroke="#173F35" strokeOpacity="0.2" strokeWidth="1.5" />
      <line x1="12" y1="54" x2="408" y2="54" stroke="#173F35" strokeOpacity="0.08" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="12" y1="24" x2="408" y2="24" stroke="#173F35" strokeOpacity="0.08" strokeWidth="1" strokeDasharray="3 3" />

      {quadrants.map((q, idx) => {
        const xBase = 24 + idx * 98;
        const topY = 86 - q.height;
        return (
          <g key={q.label}>
            {/* Left secondary building */}
            <rect
              x={xBase}
              y={topY + 14}
              width="20"
              height={q.height - 14}
              rx="3"
              fill={q.color}
              fillOpacity="0.32"
            />
            {/* Main primary building */}
            <rect x={xBase + 22} y={topY} width="26" height={q.height} rx="3" fill={q.color} />
            {/* Right stepped building */}
            <rect
              x={xBase + 50}
              y={topY + 20}
              width="16"
              height={q.height - 20}
              rx="3"
              fill={q.color}
              fillOpacity="0.58"
            />
            {/* Lit windows on main building */}
            {[0, 1, 2].map((row) => {
              const wy = topY + 8 + row * 11;
              if (wy + 5 > 82) return null;
              return (
                <g key={`${q.label}-w-${row}`}>
                  <rect x={xBase + 27} y={wy} width="6" height="5" rx="1" fill={q.accent} fillOpacity="0.9" />
                  <rect x={xBase + 37} y={wy} width="6" height="5" rx="1" fill="#F7F7F2" fillOpacity="0.65" />
                </g>
              );
            })}
            {/* Quadrant labels */}
            <text
              x={xBase + 33}
              y="100"
              textAnchor="middle"
              fill="#173F35"
              fontSize="10.5"
              fontWeight="700"
            >
              {q.label}
            </text>
            <text
              x={xBase + 33}
              y="113"
              textAnchor="middle"
              fill="#26332F"
              fillOpacity="0.72"
              fontSize="9"
              fontWeight="500"
            >
              {q.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/**
 * 3. Briefing Visual Summary Dashboard Right Graphic:
 * Circular progress gauge + Isometric Apartment / Urban Renewal Illustration
 */
export function ArchitectureStageGaugeSvg({
  progressPct,
  projectType,
  stageName,
}: {
  progressPct: number;
  projectType: string;
  stageName: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(progressPct)));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const isReconstruction = projectType.includes('재건축');
  const activeFloors = Math.max(2, Math.min(6, Math.round((clamped / 100) * 6)));

  return (
    <svg
      viewBox="0 0 340 168"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${projectType || '정비사업'} 현재 단계 ${stageName}, 전체 진행률 ${clamped}% 건축 그래픽`}
      className="h-auto w-full max-w-[340px]"
    >
      <defs>
        <linearGradient id="gaugeCardBg" x1="0" y1="0" x2="340" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E2A23" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#163C32" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id="isoFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EAF2EC" />
          <stop offset="100%" stopColor="#B8CEC0" />
        </linearGradient>
        <linearGradient id="isoSide" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7EA08F" />
          <stop offset="100%" stopColor="#4F7262" />
        </linearGradient>
      </defs>

      <rect x="1" y="1" width="338" height="166" rx="16" fill="url(#gaugeCardBg)" stroke="#F7F7F2" strokeOpacity="0.18" />

      {/* Left Zone: Circular Progress Ring Gauge */}
      <g transform="translate(66, 84)">
        <circle cx="0" cy="0" r={radius} stroke="#DCE7DF" strokeOpacity="0.18" strokeWidth="8" />
        <circle
          cx="0"
          cy="0"
          r={radius}
          stroke="#E6C983"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90)"
        />
        <text
          x="0"
          y="-3"
          textAnchor="middle"
          fill="#F7F7F2"
          fontSize="21"
          fontWeight="800"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {clamped}%
        </text>
        <text x="0" y="14" textAnchor="middle" fill="#B8D0C4" fontSize="9.5" fontWeight="600">
          단계 진행률
        </text>
      </g>

      {/* Vertical Hairline Divider */}
      <line x1="132" y1="22" x2="132" y2="146" stroke="#F7F7F2" strokeOpacity="0.14" />

      {/* Right Zone: Isometric Complex Illustration */}
      <g transform="translate(144, 14)">
        <text x="4" y="12" fill="#E6C983" fontSize="10" fontWeight="700">
          {isReconstruction ? '재건축 단지 조감 그래픽' : '재개발 정비구역 그래픽'}
        </text>

        {/* Isometric Base Slab */}
        <polygon points="10,118 96,94 182,118 96,142" fill="#0A201A" stroke="#7EA08F" strokeOpacity="0.45" strokeWidth="1" />

        {/* Secondary Left Tower */}
        <g>
          <polygon points="34,64 60,54 82,63 56,73" fill="#DCE7DF" />
          <polygon points="34,64 56,73 56,120 34,111" fill="url(#isoFront)" />
          <polygon points="56,73 82,63 82,111 56,120" fill="url(#isoSide)" />
          {[0, 1, 2, 3].map((row) => {
            const y = 74 + row * 10;
            const lit = row < Math.max(1, activeFloors - 1);
            return (
              <polygon
                key={`sec-w-${row}`}
                points={`40,${y} 50,${y + 4} 50,${y + 8} 40,${y + 4}`}
                fill={lit ? '#E6C983' : '#1D4A3E'}
                fillOpacity={lit ? '0.92' : '0.65'}
              />
            );
          })}
        </g>

        {/* Primary Tall Tower (height visually echoes residential scale) */}
        <g>
          <polygon points="84,36 116,24 146,36 114,48" fill="#F7F7F2" />
          <polygon points="84,36 114,48 114,126 84,114" fill="url(#isoFront)" />
          <polygon points="114,48 146,36 146,114 114,126" fill="url(#isoSide)" />
          {[0, 1, 2, 3, 4, 5].map((row) => {
            const y = 50 + row * 11.5;
            const litFromBottom = 6 - row <= activeFloors;
            return (
              <g key={`pri-w-${row}`}>
                <polygon
                  points={`90,${y} 98,${y + 3.2} 98,${y + 8} 90,${y + 4.8}`}
                  fill={litFromBottom ? '#E6C983' : '#173F35'}
                  fillOpacity={litFromBottom ? '0.95' : '0.6'}
                />
                <polygon
                  points={`101,${y + 4.2} 109,${y + 7.4} 109,${y + 12.2} 101,${y + 9}`}
                  fill={litFromBottom ? '#F7F7F2' : '#173F35'}
                  fillOpacity={litFromBottom ? '0.88' : '0.6'}
                />
              </g>
            );
          })}
          {/* Side balcony strips */}
          {[0, 1, 2, 3, 4].map((row) => {
            const y = 55 + row * 12;
            return (
              <polygon
                key={`pri-s-${row}`}
                points={`120,${y} 140,${y - 7.5} 140,${y - 4} 120,${y + 3.5}`}
                fill="#173F35"
                fillOpacity="0.45"
              />
            );
          })}
        </g>

        {/* Urban Renewal Detail: Tower crane for active stages < 85% or lush park for near completion */}
        {clamped < 85 ? (
          <g stroke="#E6C983" strokeWidth="1.6" strokeLinecap="round">
            <line x1="158" y1="112" x2="158" y2="38" />
            <line x1="130" y1="42" x2="176" y2="35" />
            <line x1="158" y1="38" x2="136" y2="41" />
            <line x1="138" y1="41" x2="138" y2="54" strokeDasharray="2 2" />
          </g>
        ) : (
          <g>
            <circle cx="156" cy="112" r="8" fill="#5D9E85" />
            <circle cx="164" cy="115" r="6" fill="#81BCA5" />
          </g>
        )}

        {/* Green Park Accent Foreground */}
        <circle cx="24" cy="113" r="6.5" fill="#5D9E85" />
        <circle cx="32" cy="116" r="5" fill="#81BCA5" />
      </g>
    </svg>
  );
}

/**
 * 4. Spec Icon Graphics for 01. 사업 기본 설명 Visual Spec Card Grid
 */
export function SpecMetricIcon({
  kind,
}: {
  kind: 'area' | 'units' | 'building' | 'ratio';
}) {
  if (kind === 'area') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className="h-10 w-10 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="10" fill="#DCE7DF" />
        <path d="M10 14L20 9L30 14L20 19L10 14Z" fill="#173F35" fillOpacity="0.18" stroke="#173F35" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M10 21L20 26L30 21" stroke="#173F35" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10 26L20 31L30 26" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'units') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className="h-10 w-10 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="10" fill="#DCE7DF" />
        <rect x="9" y="14" width="10" height="17" rx="1.5" fill="#173F35" fillOpacity="0.22" stroke="#173F35" strokeWidth="1.5" />
        <rect x="19" y="9" width="12" height="22" rx="1.5" fill="#173F35" />
        <rect x="22" y="13" width="2.5" height="2.5" rx="0.5" fill="#E6C983" />
        <rect x="26" y="13" width="2.5" height="2.5" rx="0.5" fill="#F7F7F2" />
        <rect x="22" y="18" width="2.5" height="2.5" rx="0.5" fill="#F7F7F2" />
        <rect x="26" y="18" width="2.5" height="2.5" rx="0.5" fill="#E6C983" />
        <rect x="22" y="23" width="2.5" height="2.5" rx="0.5" fill="#E6C983" />
        <rect x="26" y="23" width="2.5" height="2.5" rx="0.5" fill="#F7F7F2" />
        <line x1="7" y1="31" x2="33" y2="31" stroke="#173F35" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'building') {
    return (
      <svg viewBox="0 0 40 40" fill="none" className="h-10 w-10 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="10" fill="#DCE7DF" />
        <rect x="14" y="8" width="14" height="23" rx="2" fill="#173F35" fillOpacity="0.16" stroke="#173F35" strokeWidth="1.6" />
        <line x1="17" y1="13" x2="25" y2="13" stroke="#173F35" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="17" y1="18" x2="25" y2="18" stroke="#173F35" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="17" y1="23" x2="25" y2="23" stroke="#173F35" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M9 11V29M7 13L9 10L11 13M7 27L9 30L11 27" stroke="#B45309" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" fill="none" className="h-10 w-10 shrink-0" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#DCE7DF" />
      <rect x="9" y="22" width="5" height="9" rx="1" fill="#173F35" fillOpacity="0.4" />
      <rect x="17" y="16" width="5" height="15" rx="1" fill="#173F35" fillOpacity="0.72" />
      <rect x="25" y="10" width="6" height="21" rx="1" fill="#173F35" />
      <path d="M10 18L19 13L28 8" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="28" cy="8" r="2" fill="#B45309" />
    </svg>
  );
}

/**
 * 5. Horizontal 7-Step Visual Stage Roadmap for 02. 사업 단계 시각화
 */
interface CanonicalStageNode {
  id: string;
  label: string;
  keywords: string[];
}

const CANONICAL_ROADMAP_STEPS: CanonicalStageNode[] = [
  { id: 'zone', label: '정비구역 지정', keywords: ['구역', '지정', '기본계획', '안전진단'] },
  { id: 'committee', label: '추진위', keywords: ['추진위', '추진위원회'] },
  { id: 'union', label: '조합설립', keywords: ['조합설립', '조합'] },
  { id: 'implementation', label: '사업시행인가', keywords: ['사업시행', '시행인가'] },
  { id: 'management', label: '관리처분인가', keywords: ['관리처분', '분양'] },
  { id: 'relocation', label: '이주·철거', keywords: ['이주', '철거', '보상'] },
  { id: 'completion', label: '착공·준공', keywords: ['착공', '준공', '입주', '청산', '이전고시'] },
];

function StageStepGlyph({ id, strokeColor }: { id: string; strokeColor: string }) {
  switch (id) {
    case 'zone':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <path d="M12 20s6-5.2 6-10a6 6 0 10-12 0c0 4.8 6 10 6 10z" stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="12" cy="10" r="2.2" stroke={strokeColor} strokeWidth="1.8" />
        </svg>
      );
    case 'committee':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <circle cx="9" cy="9" r="3" stroke={strokeColor} strokeWidth="1.8" />
          <path d="M4 18.5c.8-2.6 2.8-4 5-4s4.2 1.4 5 4" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16.5" cy="10" r="2.2" stroke={strokeColor} strokeWidth="1.7" />
          <path d="M15 15c1.8.3 3.4 1.4 4.2 3.5" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'union':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <path d="M4 10L12 5L20 10" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="6" y1="10" x2="6" y2="18" stroke={strokeColor} strokeWidth="1.8" />
          <line x1="12" y1="10" x2="12" y2="18" stroke={strokeColor} strokeWidth="1.8" />
          <line x1="18" y1="10" x2="18" y2="18" stroke={strokeColor} strokeWidth="1.8" />
          <line x1="4" y1="19" x2="20" y2="19" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'implementation':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <rect x="5" y="4" width="14" height="16" rx="2" stroke={strokeColor} strokeWidth="1.8" />
          <path d="M8.5 11.8L11 14.3L15.8 9.2" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="8.5" y1="16.8" x2="15.5" y2="16.8" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'management':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <rect x="4.5" y="5" width="15" height="14" rx="2" stroke={strokeColor} strokeWidth="1.8" />
          <line x1="4.5" y1="10" x2="19.5" y2="10" stroke={strokeColor} strokeWidth="1.7" />
          <line x1="10" y1="10" x2="10" y2="19" stroke={strokeColor} strokeWidth="1.7" />
          <line x1="13" y1="14.5" x2="16.5" y2="14.5" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'relocation':
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <path d="M6 19V6H19" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 10L11 6" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
          <line x1="16" y1="6" x2="16" y2="13" stroke={strokeColor} strokeWidth="1.8" />
          <rect x="13" y="13" width="6" height="4.5" rx="1" stroke={strokeColor} strokeWidth="1.7" />
          <line x1="3.5" y1="19" x2="11" y2="19" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
          <rect x="5" y="9" width="6" height="11" rx="1" stroke={strokeColor} strokeWidth="1.8" />
          <rect x="11" y="4.5" width="8" height="15.5" rx="1" stroke={strokeColor} strokeWidth="1.8" />
          <line x1="14" y1="8.5" x2="16" y2="8.5" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
          <line x1="14" y1="12" x2="16" y2="12" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
          <line x1="3.5" y1="20" x2="20.5" y2="20" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}

function resolveRoadmapNodes(
  stages: BriefingStageItem[],
  currentStageName: string
): Array<{ id: string; label: string; status: StageStatus; dateInfo: string }> {
  const matched = CANONICAL_ROADMAP_STEPS.map((node) => {
    const found = stages.find((s) =>
      node.keywords.some((kw) => s.name.replace(/\s+/g, '').includes(kw))
    );
    return {
      id: node.id,
      label: node.label,
      status: found?.status ?? null,
      dateInfo: found?.dateInfo ?? '',
    };
  });

  // Determine the active index from explicit in_progress match or currentStageName keyword match
  let activeIdx = matched.findIndex((m) => m.status === 'in_progress');
  if (activeIdx === -1) {
    const normalizedCurrent = currentStageName.replace(/\s+/g, '');
    activeIdx = CANONICAL_ROADMAP_STEPS.findIndex((node) =>
      node.keywords.some((kw) => normalizedCurrent.includes(kw))
    );
  }
  if (activeIdx === -1) {
    const lastCompleted = [...matched].reverse().findIndex((m) => m.status === 'completed');
    if (lastCompleted !== -1) {
      activeIdx = Math.min(matched.length - 1, matched.length - 1 - lastCompleted);
    }
  }

  return matched.map((node, idx) => {
    let status: StageStatus = node.status ?? 'upcoming';
    if (!node.status && activeIdx !== -1) {
      if (idx < activeIdx) status = 'completed';
      else if (idx === activeIdx) status = 'in_progress';
      else status = 'upcoming';
    }
    return {
      id: node.id,
      label: node.label,
      status,
      dateInfo: node.dateInfo,
    };
  });
}

export function StageVisualRoadmap({
  stages,
  currentStageName,
}: {
  stages: BriefingStageItem[];
  currentStageName: string;
}) {
  const nodes = resolveRoadmapNodes(stages, currentStageName);

  return (
    <div className="mt-6 rounded-[16px] border border-[#173F35]/15 bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[16px] font-bold text-[#173F35]">
          정비사업 7단계 핵심 로드맵 한눈에 보기
        </p>
        <p className="text-[14px] text-[#26332F]/75">
          정비구역 지정부터 착공·준공까지 전체 흐름
        </p>
      </div>

      <div className="mt-5 overflow-x-auto pb-2">
        <ol className="flex min-w-[720px] items-start justify-between">
          {nodes.map((node, idx) => {
            const isCompleted = node.status === 'completed';
            const isActive = node.status === 'in_progress';
            const isLast = idx === nodes.length - 1;
            const nextStatus = !isLast ? nodes[idx + 1].status : null;

            const iconStroke = isCompleted || isActive ? '#F7F7F2' : '#4B5563';
            const circleStyle = isCompleted
              ? 'border-[#173F35] bg-[#173F35]'
              : isActive
                ? 'border-[#B45309] bg-[#B45309] ring-4 ring-[#B45309]/20'
                : 'border-[#CBD5E1] bg-[#F1F5F2]';

            const lineStyle =
              isCompleted && (nextStatus === 'completed' || nextStatus === 'in_progress')
                ? 'bg-[#173F35]'
                : isActive
                  ? 'bg-gradient-to-r from-[#B45309] to-[#CBD5E1]'
                  : 'bg-[#CBD5E1]';

            return (
              <li key={node.id} className="relative flex flex-1 flex-col items-center text-center">
                {!isLast && (
                  <div
                    aria-hidden="true"
                    className={`absolute left-1/2 top-[22px] h-[4px] w-full ${lineStyle}`}
                  />
                )}
                <div
                  className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${circleStyle}`}
                >
                  <StageStepGlyph id={node.id} strokeColor={iconStroke} />
                </div>
                <p
                  className={`mt-2.5 px-1 text-[14px] font-bold leading-[1.3] ${
                    isActive
                      ? 'text-[#B45309]'
                      : isCompleted
                        ? 'text-[#173F35]'
                        : 'text-[#4B5563]'
                  }`}
                >
                  {node.label}
                </p>
                <p
                  className={`mt-1 text-[12px] font-semibold ${
                    isActive
                      ? 'text-[#9A3412]'
                      : isCompleted
                        ? 'text-[#173F35]/80'
                        : 'text-[#64748B]'
                  }`}
                >
                  {isCompleted ? '완료' : isActive ? '현재 단계' : '예정'}
                </p>
                {node.dateInfo && (
                  <p className="mt-0.5 max-w-[100px] truncate text-[11px] text-[#26332F]/65 tabular-nums">
                    {node.dateInfo}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/**
 * 6. Persona Illustration Graphics for CustomExplanationScreen (5 User Types)
 */
export function PersonaIllustrationSvg({
  userType,
  className = '',
}: {
  userType: UserType;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 220 144"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`${userType} 맞춤형 브리핑 페르소나 일러스트`}
      className={className}
    >
      <rect x="1" y="1" width="218" height="142" rx="16" fill="#0F2D25" stroke="#F7F7F2" strokeOpacity="0.16" />
      <g stroke="#DCE7DF" strokeOpacity="0.08" strokeWidth="1">
        <line x1="36" y1="12" x2="36" y2="132" />
        <line x1="88" y1="12" x2="88" y2="132" />
        <line x1="140" y1="12" x2="140" y2="132" />
        <line x1="192" y1="12" x2="192" y2="132" />
        <line x1="14" y1="48" x2="206" y2="48" />
        <line x1="14" y1="96" x2="206" y2="96" />
      </g>

      {userType === '소유자' && (
        <g>
          {/* House + Land Parcel Base */}
          <polygon points="24,106 76,90 128,106 76,122" fill="#1D4F41" stroke="#8AB09E" strokeOpacity="0.5" />
          <path d="M44 74L76 48L108 74V104H44V74Z" fill="#E6EFE8" />
          <path d="M38 76L76 44L114 76" stroke="#E6C983" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="66" y="82" width="20" height="22" rx="2" fill="#173F35" />
          <rect x="52" y="76" width="10" height="10" rx="1.5" fill="#7EA08F" />
          <rect x="90" y="76" width="10" height="10" rx="1.5" fill="#7EA08F" />
          {/* Ownership Deed Card */}
          <rect x="128" y="30" width="70" height="84" rx="10" fill="#F7F7F2" />
          <rect x="138" y="42" width="38" height="6" rx="3" fill="#173F35" />
          <rect x="138" y="54" width="50" height="4" rx="2" fill="#26332F" fillOpacity="0.35" />
          <rect x="138" y="64" width="42" height="4" rx="2" fill="#26332F" fillOpacity="0.35" />
          {/* Gold Seal */}
          <circle cx="176" cy="92" r="12" fill="#E6C983" />
          <path d="M171 92.2L174.5 95.6L181.2 88.6" stroke="#173F35" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {userType === '조합원' && (
        <g>
          {/* New High-Rise Apartment Silhouette */}
          <rect x="30" y="34" width="48" height="84" rx="5" fill="#E6EFE8" />
          <rect x="78" y="54" width="28" height="64" rx="4" fill="#9BB7A7" />
          {[0, 1, 2, 3].map((r) => (
            <g key={`mem-${r}`}>
              <rect x="40" y={46 + r * 16} width="10" height="9" rx="1.5" fill={r % 2 === 0 ? '#E6C983' : '#173F35'} />
              <rect x="58" y={46 + r * 16} width="10" height="9" rx="1.5" fill={r % 2 === 1 ? '#E6C983' : '#173F35'} />
            </g>
          ))}
          {/* Key & Assembly Vote Badge */}
          <rect x="118" y="28" width="80" height="88" rx="10" fill="#F7F7F2" />
          <circle cx="144" cy="54" r="10" stroke="#173F35" strokeWidth="3" fill="#DCE7DF" />
          <line x1="154" y1="54" x2="184" y2="54" stroke="#173F35" strokeWidth="3" strokeLinecap="round" />
          <line x1="172" y1="54" x2="172" y2="62" stroke="#173F35" strokeWidth="3" strokeLinecap="round" />
          <line x1="181" y1="54" x2="181" y2="60" stroke="#173F35" strokeWidth="3" strokeLinecap="round" />
          <rect x="130" y="76" width="56" height="8" rx="4" fill="#173F35" />
          <rect x="130" y="90" width="42" height="6" rx="3" fill="#E6C983" />
          <rect x="130" y="100" width="48" height="5" rx="2.5" fill="#26332F" fillOpacity="0.3" />
        </g>
      )}

      {userType === '주거용 세입자' && (
        <g>
          {/* Rental Apartment & Protection Shield */}
          <rect x="28" y="42" width="66" height="74" rx="8" fill="#E6EFE8" />
          <rect x="40" y="54" width="14" height="14" rx="2" fill="#173F35" />
          <rect x="68" y="54" width="14" height="14" rx="2" fill="#E6C983" />
          <rect x="40" y="76" width="14" height="14" rx="2" fill="#E6C983" />
          <rect x="68" y="76" width="14" height="14" rx="2" fill="#173F35" />
          <rect x="52" y="98" width="18" height="18" rx="2" fill="#26594B" />
          {/* Protection Shield Emblem */}
          <path
            d="M158 30L192 44V74C192 94 176 110 158 118C140 110 124 94 124 74V44L158 30Z"
            fill="#F7F7F2"
            stroke="#E6C983"
            strokeWidth="3"
          />
          <path d="M144 74L154 84L173 63" stroke="#173F35" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {userType === '상가·영업 세입자' && (
        <g>
          {/* Storefront with Awning */}
          <rect x="28" y="54" width="84" height="62" rx="6" fill="#E6EFE8" />
          <path d="M22 54L32 34H108L118 54H22Z" fill="#E6C983" />
          <line x1="46" y1="34" x2="42" y2="54" stroke="#173F35" strokeWidth="2" />
          <line x1="70" y1="34" x2="70" y2="54" stroke="#173F35" strokeWidth="2" />
          <line x1="94" y1="34" x2="98" y2="54" stroke="#173F35" strokeWidth="2" />
          <rect x="38" y="66" width="34" height="32" rx="3" fill="#173F35" />
          <rect x="80" y="66" width="22" height="50" rx="2" fill="#7EA08F" />
          {/* Business Compensation Chart Card */}
          <rect x="128" y="34" width="70" height="82" rx="10" fill="#F7F7F2" />
          <rect x="139" y="82" width="10" height="20" rx="2" fill="#9BB7A7" />
          <rect x="155" y="70" width="10" height="32" rx="2" fill="#26594B" />
          <rect x="171" y="56" width="12" height="46" rx="2" fill="#173F35" />
          <path d="M141 72L160 60L177 46" stroke="#B45309" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="177" cy="46" r="3" fill="#B45309" />
        </g>
      )}

      {userType === '조합 운영자' && (
        <g>
          {/* Transparency Governance Board */}
          <rect x="28" y="28" width="94" height="88" rx="10" fill="#F7F7F2" />
          <rect x="38" y="40" width="44" height="6" rx="3" fill="#173F35" />
          {[0, 1, 2].map((r) => (
            <g key={`op-${r}`}>
              <rect x="38" y={56 + r * 18} width="12" height="12" rx="3" fill="#173F35" />
              <path
                d={`M41 ${62 + r * 18} L43.5 ${64.5 + r * 18} L47.5 ${59.5 + r * 18}`}
                stroke="#E6C983"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="56" y={59 + r * 18} width={54 - r * 8} height="6" rx="3" fill="#26332F" fillOpacity="0.45" />
            </g>
          ))}
          {/* Legal Compliance Scales / Seal */}
          <circle cx="164" cy="72" r="34" fill="#1C4D40" stroke="#E6C983" strokeWidth="2.5" />
          <line x1="164" y1="50" x2="164" y2="92" stroke="#F7F7F2" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="146" y1="58" x2="182" y2="58" stroke="#E6C983" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M146 58L140 72H152L146 58Z" fill="#DCE7DF" />
          <path d="M182 58L176 72H188L182 58Z" fill="#DCE7DF" />
          <line x1="152" y1="92" x2="176" y2="92" stroke="#F7F7F2" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
