// SchoolHub original monochrome line icons, 24-unit grid. All paths are static.
const art=Object.freeze({
 dashboard:'<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/>',
 students:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',
 student:'<path d="m2 8 10-5 10 5-10 5zM6 10v6c3 3 9 3 12 0v-6m4-2v8"/>',
 teacher:'<rect x="8" y="3" width="13" height="11" rx="1"/><circle cx="5" cy="11" r="2.5"/><path d="M2 21v-4a3 3 0 0 1 6 0v4m1-6 5-5m0 4v4m-3 0h7"/>',
 school:'<path d="M3 21h18M5 21V10l7-6 7 6v11M10 21v-5h4v5M8 12h2m4 0h2M12 4V2h5"/>',
 club:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
 service:'<path d="M12 20 4 12C-1 6 7 2 12 8c5-6 13-2 8 4zM8 12h8m-4-4v8"/>',
 scout:'<path d="M12 2 9 7l3 4 3-4zM12 11C5 3 1 12 7 15l3-2m2-2c7-8 11 1 5 4l-3-2M8 16h8m-4 0v5m0-3-3 3m3-3 3 3"/>',
 settings:'<path d="M10 3h4l.8 3 2 .9 2.8-1.1 2 3.4-2.2 2 .1 2.5 2.1 2-2 3.4-2.8-1.1-2 .9-.8 3h-4l-.8-3-2-.9-2.8 1.1-2-3.4 2.1-2 .1-2.5-2.2-2 2-3.4L7.2 7l2-.9z"/><circle cx="12" cy="12" r="3"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/>', download:'<path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 archive:'<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v13h14V8m-10 5h6"/>',
 clipboard:'<path d="M8 5H5v16h14V5h-3M8 3h8v5H8zM8 12h8m-8 4h8"/>',
 attendance:'<path d="M8 5H5v16h14V5h-3M8 3h8v5H8zM8 14l3 3 5-6"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
 history:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7m2-4v6l4 2"/>',
 photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m3 17 5-4 4 3 4-6 5 6"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h2m3 0h2m3 0h2m-12 4h2m3 0h2"/>',
 document:'<path d="M5 3h9l5 5v13H5zM14 3v5h5M8 12h8m-8 4h8"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>', check:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-7"/>',
 blocked:'<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>', warning:'<path d="M12 3 2 21h20zM12 9v5m0 3v.5"/>',
 trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>', search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>',
 zoomIn:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>', zoomOut:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6"/>',
 reset:'<path d="M4 10a8 8 0 1 1 2 8M4 3v7h7"/>', move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
 left:'<path d="M20 12H4m6-6-6 6 6 6"/>', right:'<path d="M4 12h16m-6-6 6 6-6 6"/>', down:'<path d="M12 4v16m-6-6 6 6 6-6"/>'
});
export function icon(key){if(!Object.hasOwn(art,key))return '';return `<svg class="sh-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${art[key]}</svg>`;}
export const iconNames=Object.freeze(Object.keys(art));
