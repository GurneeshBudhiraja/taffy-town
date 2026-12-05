// Inline feed card art for Full Bars: a thumbnail of the actual flat for this post, with one
// router already pinging, so the card shows today's puzzle rather than a generic logo.
import { planFor } from '../../shared/signal/custom';
import { postData } from '../lib/platform';

export const mountSplashArt = (el: HTMLElement, day: string): void => {
  const plan = planFor(day, postData.custom);
  const { w, h, floor, wallE, wallS } = plan;
  const n = w * h;
  let floorRects = '';
  let outline = '';
  let walls = '';
  let brick = '';
  for (let i = 0; i < n; i++) {
    if (!floor[i]) continue;
    const x = (i % w) * 10;
    const y = Math.floor(i / w) * 10;
    const cx = i % w;
    const cy = Math.floor(i / w);
    floorRects += `<rect x="${x}" y="${y}" width="10.1" height="10.1"/>`;
    if (cy === 0 || !floor[i - w]) outline += `M${x} ${y}h10`;
    if (cy === h - 1 || !floor[i + w]) outline += `M${x} ${y + 10}h10`;
    if (cx === 0 || !floor[i - 1]) outline += `M${x} ${y}v10`;
    if (cx === w - 1 || !floor[i + 1]) outline += `M${x + 10} ${y}v10`;
    if (wallE[i] === 1) walls += `M${x + 10} ${y}v10`;
    if (wallS[i] === 1) walls += `M${x} ${y + 10}h10`;
    if (wallE[i] === 2) brick += `M${x + 10} ${y}v10`;
    if (wallS[i] === 2) brick += `M${x} ${y + 10}h10`;
  }
  const gadgets = plan.devices.map((d) => `<rect x="${(d.cell % w) * 10 + 1.6}" y="${Math.floor(d.cell / w) * 10 + 1.6}" width="6.8" height="6.8" rx="1.8"/>`).join('');
  // Sit the router somewhere central-ish on the floor.
  const mid = plan.rooms.slice().sort((a, b) => b.cells.length - a.cells.length)[0]!.cells;
  const spot = mid[Math.floor(mid.length / 2)]!;
  const rx = (spot % w) * 10 + 5;
  const ry = Math.floor(spot / w) * 10 + 5;
  el.innerHTML = `
  <svg viewBox="-3 -3 ${w * 10 + 6} ${h * 10 + 6}" style="height:100%;width:auto;max-width:100%;overflow:visible">
    <g fill="#1e2c52">${floorRects}</g>
    <g fill="none" stroke="#5df2b0" stroke-width="1.1">
      <circle class="sr" cx="${rx}" cy="${ry}" r="8"/><circle class="sr d2" cx="${rx}" cy="${ry}" r="8"/><circle class="sr d3" cx="${rx}" cy="${ry}" r="8"/>
    </g>
    <path d="${brick}" stroke="#f08a52" stroke-width="3.2" fill="none"/>
    <path d="${walls}" stroke="#fdf6e3" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <path d="${outline}" stroke="#fdf6e3" stroke-width="2.6" stroke-linecap="square" fill="none"/>
    <g fill="#fdf6e3" stroke="#17223b" stroke-width=".6">${gadgets}</g>
    <g transform="translate(${rx - 6} ${ry - 7}) scale(1.2)">
      <path d="M3 5.2 L2 1.6 M7 5.2 L8 1.6" stroke="#17223b" stroke-width=".8" stroke-linecap="round"/>
      <circle cx="2" cy="1.6" r=".8" fill="#5df2b0" stroke="#17223b" stroke-width=".35"/><circle cx="8" cy="1.6" r=".8" fill="#5df2b0" stroke="#17223b" stroke-width=".35"/>
      <rect x="1" y="4.4" width="8" height="4.4" rx="1.6" fill="#fdf6e3" stroke="#17223b" stroke-width=".6"/>
      <circle cx="3.6" cy="6.3" r=".62" fill="#17223b"/><circle cx="6.4" cy="6.3" r=".62" fill="#17223b"/>
      <path d="M4.2 7.4 Q5 8.1 5.8 7.4" stroke="#17223b" stroke-width=".45" fill="none" stroke-linecap="round"/>
    </g>
  </svg>`;
  const style = document.createElement('style');
  style.textContent = `.sr{transform-box:fill-box;transform-origin:center;animation:sr 2.6s linear infinite;opacity:0}.sr.d2{animation-delay:-.87s}.sr.d3{animation-delay:-1.73s}@keyframes sr{from{transform:scale(.4);opacity:.9}to{transform:scale(4.2);opacity:0}}`;
  el.appendChild(style);
};
