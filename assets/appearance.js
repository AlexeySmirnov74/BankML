export const palettes=[
 {id:'blue',name:'Синяя',description:'Синий, бирюзовый и светлый фон',colors:['#285fe8','#087f77','#10213b','#edf2ff']},
 {id:'emerald',name:'Изумрудная',description:'Изумрудный, морской и мягкий зелёный',colors:['#087863','#2368a0','#10362e','#e7f3ed']},
 {id:'indigo',name:'Индиго',description:'Индиго, сиреневый и холодный белый',colors:['#6346c5','#347481','#211c41','#efecfb']},
 {id:'graphite',name:'Графитовая',description:'Графит, медный акцент и тёплый фон',colors:['#785125','#3e6872','#282c33','#f4eee5']}
];
export function normalizePalette(value){return palettes.some(p=>p.id===value)?value:'blue';}
export function applyPalette(value){const id=normalizePalette(value);document.documentElement.dataset.palette=id;document.querySelectorAll('[data-palette-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.paletteChoice===id)));return id;}
