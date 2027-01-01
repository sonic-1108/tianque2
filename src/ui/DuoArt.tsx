import { useId } from 'react';
import { legal, type Board, type Mode, type Seat } from '../game/duo';

// All emblems use the same 32-unit brush grid, including the faces of the memory deck.
const paths = [
  'M23 25A13 13 0 1 1 19 4Q6 17 23 25ZM22 5V14M18 9H27',
  'M2 20Q6 8 15 8T28 19Q21 11 15 17T2 20ZM4 25Q10 20 16 24T28 23',
  'M3 18Q8 7 16 12L23 17Q24 10 30 9L28 17L30 23Q25 23 22 20Q11 29 3 18ZM8 17h1M12 8q0-5-4-5M14 8q1-5 5-4',
  'M5 24Q9 17 12 14L2 6L15 10L24 3L19 13Q22 16 30 11L24 21L15 19L6 29',
  'M16 27Q6 17 16 4Q26 17 16 27ZM16 27Q3 26 3 12L10 16M16 27Q29 26 29 12L22 16',
  'M11 4H21M11 6C1 9 1 21 11 23H21C31 21 31 9 21 6ZM14 6Q9 14 14 23M18 6Q23 14 18 23M16 24V30',
  'M10 29L17 3M9 21L16 23M12 13L18 15M16 12Q25 3 29 8L16 12M12 17Q6 7 3 9L12 17M13 22Q23 14 26 21Z',
  'M16 2V30M4 9L28 23M4 23L28 9M11 5L16 10L21 5M11 27L16 22L21 27M5 15L10 13L9 7M23 25L22 19L27 17',
  'M7 26L13 8L26 3L23 17Z M4 21L13 30M3 30L9 24M12 20L23 7',
  'M4 7L16 3L28 7V15Q27 23 16 29Q5 23 4 15ZM16 4V25M5 12H27',
  'M16 2L10 15H17L12 30L26 11H18L22 2Z',
  'M3 26L8 21L15 28L24 19L22 6L9 9L5 17L8 21M8 21L21 8M18 3L28 13',
  'M4 16H28M14 6L4 16L14 26',
  'M16 4V28M6 14L16 4L26 14',
  'M4 16H28M18 6L28 16L18 26',
];
export function Glyph({ i }: { i: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width="28"
      height="28"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d={paths[i]} />
    </svg>
  );
}
const sky = {
  dragon: ['#0c2536', '#267e7b'],
  pairs: ['#502743', '#d67852'],
  sword: ['#351a24', '#a44935'],
  boat: ['#153b52', '#5faba4'],
  four: ['#28233d', '#71648a'],
};
export function Cover({ mode, hit = false }: { mode: Mode; hit?: boolean }) {
  const id = useId();
  const [deep, light] = sky[mode];
  return (
    <svg
      className={'duo-cover ' + (hit ? 'duo-hit' : '')}
      viewBox="0 0 320 128"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2="0%" y2="100%">
          <stop stopColor={deep} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
      </defs>
      <path d="M0 0H320V128H0Z" fill={'url(#' + id + ')'} />
      <circle cx={mode === 'boat' ? 96 : 212} cy="61" r={mode === 'boat' ? 30 : 42} fill="#ffe6ab" opacity=".92" />
      <g fill={deep} opacity=".58">
        <path d="M0 80L57 44L73 56L105 27L161 81L190 69L226 88L286 47L320 63V128H0Z" />
        <path d="M0 101L63 82L95 96L129 69L195 105L320 75V128H0Z" />
      </g>
      <path fill={deep} d="M0 47L40 69L52 63L92 90L131 111L178 109L237 101L294 65L320 70V128H0Z" />
      <g fill="#fff0c1">
        {Array.from({ length: 16 }, (_, i) => (
          <circle key={i} cx={24 + ((i * 53) % 277)} cy={15 + ((i * 23) % 56)} r={i % 3 ? 0.7 : 1.3} />
        ))}
      </g>
      {mode === 'dragon' && (
        <g className="duo-dragon" strokeLinejoin="round">
          <path d="M-4 109Q69 22 146 88T276 94Q326 27 224 36" fill="none" stroke="#ba9352" strokeWidth="28" />
          <path d="M-4 109Q69 22 146 88T276 94Q326 27 224 36" fill="none" stroke="#0c4149" strokeWidth="24" />
          <path
            d="M-4 109Q69 22 146 88T276 94Q326 27 224 36"
            fill="none"
            stroke="#53a096"
            strokeWidth="16"
            strokeDasharray="2 10"
          />
          <path
            fill="#082937"
            stroke="#edc47a"
            strokeWidth="2"
            d="M232 45L268 10L250 34L280 28L254 47L271 56L235 61L249 74L220 68L196 88L204 74L177 79L168 68L188 57L192 39L159 21L196 30L190 10L213 33Z"
          />
          <path fill="#65c8b2" d="M189 57L208 56L186 67L168 68ZM208 40L251 26L228 43L244 46L207 56L221 43Z" />
          <path
            stroke="#ffe294"
            strokeWidth="2"
            fill="none"
            d="M182 66C130 89 151 44 125 59S99 54 102 49M179 75Q146 108 120 83"
          />
          <path fill="#ffd367" d="M196 42L213 48L199 51Z" />
          <path fill="#fff4ce" d="M182 77L189 77L182 85Z" />
        </g>
      )}
      {mode === 'boat' && (
        <g fill="#ffe6b0">
          <path d="M142 96L234 96L214 107H161ZM187 31V92H151Q175 70 187 31M193 23Q230 53 223 92H193Z" />
          <path d="M73 112H251M160 117H222M135 110H151" stroke="#7ad5b5" strokeWidth="2" />
        </g>
      )}
      {mode === 'sword' &&
        [-1, 1].map((s) => (
          <g key={s} className="duo-blade" transform={`translate(183 64) scale(${s} 1)`}>
            <path fill="#f9f6de" d="M-43 33L51-47L70-49L58-35L-36 40Z" />
            <path fill="#68abb5" d="M-40 37L70-49L58-35L-36 40Z" />
            <path stroke="#edb451" strokeWidth="8" d="M-52 21L-29 51M-40 37L-68 59" />
          </g>
        ))}
      {mode === 'pairs' &&
        [124, 183, 243, 279].map((x, j) => (
          <g key={x} transform={`translate(${x} ${[28, 53, 37, 18][j]}) scale(${j === 1 ? 1.32 : 0.79})`}>
            <path d="M0-60V50" stroke="#fbc36f" strokeWidth="2" />
            <ellipse rx="20" ry="22" fill="#bd3725" stroke="#ffbd5e" />
            <ellipse rx="12" ry="22" fill="#fd7240" stroke="#ffd897" />
            <path stroke="#ffdc8d" d="M0-22V22M-8-22H8M-8 22H8" strokeWidth="3" />
          </g>
        ))}
      {mode === 'four' && (
        <g transform="translate(188 64) rotate(-13)">
          <rect x="-66" y="-49" width="132" height="98" rx="6" fill="#d7aa6c" />
          {[-2, -1, 0, 1, 2].map((i) => (
            <path key={i} d={`M${i * 23} -40v80 M-58 ${i * 18}H58`} stroke="#713e28" />
          ))}
          {[-1, 0, 1].map((i) => (
            <g key={i}>
              <circle cx={i * 23} cy={i * 18} r="10" fill="#1a2333" />
              <circle cx={i * 23} cy={i * 18 - 19} r="9" fill="#fff4cd" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
export function Tactical({ b, me, move }: { b: Board; me: Seat; move: (n: number) => void }) {
  if (b.mode === 'four')
    return (
      <div className="duo-four">
        {Array.from({ length: 7 }, (_, col) => (
          <button
            key={col}
            aria-label={'第' + (col + 1) + '列落子'}
            disabled={!legal(b, me, col)}
            onClick={() => move(col)}
          >
            {Array.from({ length: 6 }, (_, row) => {
              const k = row * 7 + col;
              return <i key={k} data-seat={b.cards[k]} className={b.last.includes(k) ? 'landed' : ''} />;
            })}
          </button>
        ))}
      </div>
    );
  return (
    <div className="duo-raid">
      <div className="duo-beast">
        <Cover mode="dragon" key={b.hp[1]} hit={b.hp[1] < 15} />
        <meter max={15} value={b.hp[1]} />
        <b>蛟龙 {b.hp[1]} / 15</b>
        <span>
          心火 {'◆'.repeat(Math.max(0, b.hp[0]))}
          {'◇'.repeat(3 - Math.max(0, b.hp[0]))}　{b.round}/7
        </span>
      </div>
      <div className="duo-nine">
        {b.cards.map((v, k) => (
          <button
            key={k}
            data-rune={v}
            aria-label={['雷', '剑', '莲'][v + 1] + (k + 1)}
            disabled={!legal(b, me, k)}
            onClick={() => move(k)}
          >
            <Glyph i={v === 0 ? 8 : v < 0 ? 10 : 4} />
            {b.picks.includes(k) && <small>{b.picks[me] === k ? '我' : '友'}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}
