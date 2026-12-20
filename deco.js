// Small drawings in the bottom-right corner on holidays and birthdays.
const svg = b => `<svg viewBox="0 0 300 300" aria-hidden="true">${b}</svg>`;
const DECO = {
  'h-xmas': svg(`<rect x="138" y="232" width="24" height="40" fill="#6b3e1e"/>
    <polygon points="150,40 200,120 100,120" fill="#1f7a4a"/><polygon points="150,85 220,180 80,180" fill="#1a6b40"/><polygon points="150,135 240,240 60,240" fill="#155c36"/>
    <polygon points="150,22 157,38 175,38 161,48 166,65 150,55 134,65 139,48 125,38 143,38" fill="#f4c430"/>
    ${[[130,105,'#d62828'],[172,112,'#f4c430'],[115,160,'#4cc9f0'],[186,165,'#d62828'],[150,150,'#f4c430'],[100,220,'#f4c430'],[150,205,'#d62828'],[202,222,'#4cc9f0']].map(([x,y,c]) => `<circle cx="${x}" cy="${y}" r="7" fill="${c}"/>`).join('')}
    <rect x="40" y="246" width="56" height="44" rx="4" fill="#d62828"/><rect x="63" y="246" width="10" height="44" fill="#f4c430"/><rect x="40" y="262" width="56" height="9" fill="#f4c430"/>
    <rect x="200" y="252" width="64" height="38" rx="4" fill="#2a9d8f"/><rect x="226" y="252" width="10" height="38" fill="#fff"/><rect x="200" y="266" width="64" height="9" fill="#fff"/>
    <rect x="150" y="262" width="44" height="28" rx="4" fill="#f4c430"/><rect x="168" y="262" width="8" height="28" fill="#d62828"/>`),
  'h-halloween': svg(`<ellipse cx="150" cy="235" rx="95" ry="62" fill="#ff7b00"/><ellipse cx="110" cy="235" rx="42" ry="60" fill="#f06a00"/><ellipse cx="190" cy="235" rx="42" ry="60" fill="#f06a00"/>
    <rect x="142" y="160" width="16" height="26" rx="5" fill="#3b5d1e"/>
    <polygon points="105,215 130,215 118,195" fill="#1a0b2e"/><polygon points="170,215 195,215 182,195" fill="#1a0b2e"/>
    <path d="M100 250 Q150 290 200 250 L188 252 L178 262 L166 252 L150 266 L134 252 L122 262 L112 252 Z" fill="#1a0b2e"/>`),
  'h-easter': svg(`<path d="M0 300 Q60 200 120 260 Q180 190 240 255 Q280 215 300 240 L300 300 Z" fill="#6cbf5a"/>
    <ellipse cx="95" cy="235" rx="34" ry="45" fill="#ff9ecb"/><path d="M62 230 Q95 215 128 230" stroke="#fff" stroke-width="7" fill="none"/>
    <ellipse cx="170" cy="245" rx="32" ry="42" fill="#7cc6fe"/>${[[158,232],[182,232],[170,258]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#fff"/>`).join('')}
    <ellipse cx="240" cy="250" rx="28" ry="37" fill="#ffe066"/><path d="M213 250 l9 -8 l9 8 l9 -8 l9 8 l9 -8" stroke="#ff7eb9" stroke-width="5" fill="none"/>`),
  'h-birthday': svg(`${[[60,90,'#ff4f9a'],[110,60,'#3ec6ff'],[250,80,'#ffcf3f']].map(([x,y,c]) => `<path d="M${x} ${y + 42} Q${x + 12} ${y + 90} ${x} ${y + 140}" stroke="#3a2350" stroke-width="2" fill="none"/><ellipse cx="${x}" cy="${y}" rx="30" ry="38" fill="${c}"/><ellipse cx="${x - 10}" cy="${y - 12}" rx="7" ry="10" fill="#fff" opacity=".5"/>`).join('')}
    <rect x="120" y="215" width="150" height="70" rx="12" fill="#ff8fc0"/><rect x="135" y="175" width="120" height="50" rx="10" fill="#fff3c4"/>
    <path d="M120 240 q18 14 37 0 t37 0 t38 0 t38 0" stroke="#fff" stroke-width="8" fill="none"/>
    ${[160,195,230].map(x => `<rect x="${x - 4}" y="148" width="8" height="30" rx="3" fill="#3ec6ff"/><ellipse cx="${x}" cy="140" rx="6" ry="10" fill="#ffb703"/>`).join('')}`),
  'h-valentine': svg(`<path d="M150 280 C40 200 30 120 95 105 C125 98 145 120 150 140 C155 120 175 98 205 105 C270 120 260 200 150 280 Z" fill="#e63962"/>
    <path d="M230 120 C200 95 205 70 222 68 C230 67 236 74 237 80 C239 74 245 67 253 68 C270 70 272 95 230 120 Z" fill="#ff8fab"/>`),
  'h-newyear': svg(`${[[90,110,'#ffd166'],[210,80,'#ff6b9a'],[180,190,'#9fb0ff']].map(([x,y,c]) => Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<line x1="${x + Math.cos(a) * 14}" y1="${y + Math.sin(a) * 14}" x2="${x + Math.cos(a) * 52}" y2="${y + Math.sin(a) * 52}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`; }).join('') + `<circle cx="${x}" cy="${y}" r="7" fill="${c}"/>`).join('')}`),
  'h-july4': svg(`${[[100,100,'#d62839'],[210,140,'#5b8cff'],[140,210,'#ffffff']].map(([x,y,c]) => Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<line x1="${x}" y1="${y}" x2="${x + Math.cos(a) * 50}" y2="${y + Math.sin(a) * 50}" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 7"/>`; }).join('')).join('')}`),
  'h-stpatrick': svg(`${['#e63946','#f4a261','#f2c200','#57cc99','#4895ef','#7b2cbf'].map((c, i) => `<path d="M${30 + i * 12} 300 A${120 - i * 12} ${120 - i * 12} 0 0 1 ${270 - i * 12} 300" stroke="${c}" stroke-width="12" fill="none"/>`).join('')}
    <ellipse cx="230" cy="285" rx="46" ry="14" fill="#f2c200"/><path d="M188 250 Q230 300 272 250 L272 285 Q230 305 188 285 Z" fill="#1a1a1a"/><ellipse cx="230" cy="250" rx="44" ry="12" fill="#2b2b2b"/>
    ${[[212,244],[230,240],[248,245],[221,236],[240,234]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#f2c200" stroke="#b8860b" stroke-width="2"/>`).join('')}`),
  'h-nikolaus': svg(`<path d="M110 120 L110 230 Q110 260 140 262 L230 262 Q262 262 262 236 Q262 214 230 212 L170 212 L170 120 Z" fill="#c62828"/>
    <rect x="98" y="104" width="86" height="28" rx="12" fill="#fff"/><rect x="104" y="250" width="160" height="22" rx="10" fill="#3b0d0d"/>
    <rect x="118" y="62" width="26" height="48" rx="4" fill="#2e7d32" transform="rotate(-10 131 86)"/><circle cx="160" cy="86" r="18" fill="#ffca28"/><rect x="150" y="54" width="8" height="40" rx="4" fill="#fff" transform="rotate(14 154 74)"/>`),
  'h-unity': svg(`<rect x="40" y="110" width="220" height="26" fill="#1a1a1a"/><rect x="30" y="96" width="240" height="16" fill="#2a2a2a"/>
    ${[52,92,132,172,212,240].map(x => `<rect x="${x}" y="136" width="14" height="130" fill="#2a2a2a"/>`).join('')}<rect x="30" y="266" width="240" height="14" fill="#1a1a1a"/>
    <path d="M130 96 L150 70 L170 96 Z" fill="#1a1a1a"/><rect x="0" y="282" width="100" height="18" fill="#000"/><rect x="100" y="282" width="100" height="18" fill="#dd0000"/><rect x="200" y="282" width="100" height="18" fill="#ffce00"/>`),
  'h-wall': svg(`${[0,100,200].map((x, i) => `<path d="M${x + 4} 300 L${x + 4} 90 Q${x + 50} 70 ${x + 96} 90 L${x + 96} 300 Z" fill="${['#c9cdd1','#bfc4c8','#c6cace'][i]}" stroke="#7a7f84" stroke-width="3"/>`).join('')}
    <path d="M20 200 Q60 150 90 210 T150 190" stroke="#ff3ea5" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="160" cy="150" r="30" fill="#ffd60a"/><circle cx="152" cy="144" r="4" fill="#1b1b1b"/><circle cx="170" cy="144" r="4" fill="#1b1b1b"/><path d="M148 160 Q160 170 172 160" stroke="#1b1b1b" stroke-width="4" fill="none"/>
    <path d="M215 260 L240 150 L265 260" stroke="#00b4d8" stroke-width="14" fill="none" stroke-linejoin="round"/>`),
  'h-mothers': svg(`${[[110,150,'#ff7aa8'],[160,120,'#c9b3ff'],[205,160,'#ffb3c9']].map(([x,y,c]) => `<path d="M${x} ${y} Q150 230 150 290" stroke="#4fa96b" stroke-width="6" fill="none"/>${Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `<circle cx="${x + Math.cos(a) * 18}" cy="${y + Math.sin(a) * 18}" r="14" fill="${c}"/>`; }).join('')}<circle cx="${x}" cy="${y}" r="10" fill="#ffd166"/>`).join('')}
    <path d="M128 250 L150 236 L172 250 L162 262 L150 252 L138 262 Z" fill="#e0578d"/>`),
  'h-fathers': svg(`<rect x="70" y="200" width="160" height="52" rx="8" fill="#b5651d"/><rect x="70" y="200" width="160" height="10" fill="#8a4a14"/>
    <circle cx="100" cy="262" r="22" fill="#333"/><circle cx="100" cy="262" r="8" fill="#999"/><circle cx="200" cy="262" r="22" fill="#333"/><circle cx="200" cy="262" r="8" fill="#999"/>
    <path d="M230 214 L280 170" stroke="#5a3210" stroke-width="8" stroke-linecap="round"/>${[95,125,155,185].map(x => `<rect x="${x}" y="176" width="20" height="30" rx="4" fill="#ffb703" stroke="#8a4a14" stroke-width="2"/>`).join('')}`),
};

