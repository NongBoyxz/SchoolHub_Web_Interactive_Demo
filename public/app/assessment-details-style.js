// Isolated assessment modal styles. Keep global site dialog rules outside this component.
export const assessmentDetailStyles = `:host{font-family:system-ui,"Noto Sans Thai",sans-serif;font-size:14px;line-height:1.5;color:#213a49}*,*::before,*::after{box-sizing:border-box}button,input,select{font-family:inherit}#assessment-detail-dialog[open]{display:block}#assessment-detail-dialog .btn{padding:8px 15px;border:1px solid #ccdce5;border-radius:8px;background:#f2f6f8;color:#213a49;cursor:pointer;min-height:44px}
#assessment-detail-dialog{box-sizing:border-box;width:min(1100px,94vw);max-width:94vw;height:min(680px,90vh);height:min(680px,90dvh);max-height:90vh;max-height:90dvh;position:fixed;inset:0;margin:auto;padding:0;border:1px solid #d7e1e8;border-radius:16px;background:#fff;color:#213a49;box-shadow:0 18px 60px #102c4260;overflow:hidden}
#assessment-detail-dialog::backdrop{background:#102b40a3}
#assessment-detail-dialog.ad-fallback{position:fixed;inset:0;z-index:10000;box-shadow:0 0 0 100vmax #102b40a3}
#assessment-detail-dialog .ad-frame{display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden}
#assessment-detail-dialog .ad-header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:18px 22px;border-bottom:1px solid #dce5eb;flex:none;background:#fff}
#assessment-detail-dialog h2{font-size:20px;line-height:1.45;margin:0;color:#153d55;overflow-wrap:anywhere}
#assessment-detail-dialog .ad-muted{font-size:13px;color:#576e7b;margin:5px 0;line-height:1.5}
#assessment-detail-dialog .ad-close{min-width:54px;min-height:44px;border:1px solid #ccdce5;border-radius:8px;background:#f2f6f8;color:#213a49;cursor:pointer;font:inherit;flex:none}
#assessment-detail-dialog .ad-body{padding:18px 22px;overflow:auto;overscroll-behavior:contain;min-height:0;flex:1 1 0;-webkit-overflow-scrolling:touch}
#assessment-detail-dialog .ad-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 16px}
#assessment-detail-dialog .ad-stat{padding:12px;border:1px solid #dce5eb;border-radius:10px;background:#f5f8fa;display:grid;gap:5px}
#assessment-detail-dialog .ad-stat strong{font-size:24px;color:#174961}
#assessment-detail-dialog .ad-stat span{font-size:13px}
#assessment-detail-dialog .ad-filters{display:grid;grid-template-columns:2fr 1fr;gap:12px;margin-bottom:12px}
#assessment-detail-dialog .ad-field{display:grid;gap:5px;font-size:13px;min-width:0}
#assessment-detail-dialog .ad-field input,#assessment-detail-dialog .ad-field select{width:100%;box-sizing:border-box;min-height:44px;border:1px solid #ccdce5;border-radius:8px;padding:8px;font-size:16px;color:#213a49;background:#fff}
#assessment-detail-dialog .ad-warning,#assessment-detail-dialog .ad-message,#assessment-detail-dialog .ad-empty{padding:12px;border-radius:8px;background:#f5f8fa;line-height:1.6;overflow-wrap:anywhere}
#assessment-detail-dialog .ad-warning{background:#fff6e4;color:#74501b;margin:0 0 14px}
#assessment-detail-dialog .ad-results{overflow-x:auto}
#assessment-detail-dialog .ad-table{width:100%;border-collapse:collapse;table-layout:auto;font-size:14px}
#assessment-detail-dialog .ad-table th,#assessment-detail-dialog .ad-table td{padding:10px;text-align:left;vertical-align:top;border-bottom:1px solid #e0e8ed;overflow-wrap:anywhere}
#assessment-detail-dialog .ad-table th{background:#f0f5f8;white-space:nowrap;font-size:13px}
#assessment-detail-dialog .ad-badge{display:inline-block;border-radius:6px;padding:4px 7px;background:#edf1f5;color:#405568;white-space:nowrap}
#assessment-detail-dialog .ad-badge[data-result="ผ"]{background:#e5f4ed;color:#21654c}
#assessment-detail-dialog .ad-badge[data-result="มผ"]{background:#fff0dc;color:#875314}
#assessment-detail-dialog .ad-note{margin:5px 0 0;color:#4d626e;white-space:pre-wrap;overflow-wrap:anywhere}
#assessment-detail-dialog button:focus-visible,#assessment-detail-dialog input:focus-visible,#assessment-detail-dialog select:focus-visible{outline:2px solid #237ba1;outline-offset:2px}
@media(max-width:760px){#assessment-detail-dialog{width:96vw;max-width:96vw;height:94vh;height:94dvh;max-height:94vh;max-height:94dvh;border-radius:12px}#assessment-detail-dialog .ad-frame{height:100%;max-height:none}#assessment-detail-dialog .ad-header,#assessment-detail-dialog .ad-body{padding:12px}#assessment-detail-dialog h2{font-size:17px}#assessment-detail-dialog .ad-summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}#assessment-detail-dialog .ad-stat{padding:8px}#assessment-detail-dialog .ad-filters{grid-template-columns:1fr;gap:8px}#assessment-detail-dialog .ad-table,#assessment-detail-dialog .ad-table tbody{display:block;width:100%}#assessment-detail-dialog .ad-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}#assessment-detail-dialog .ad-table tr{display:block;margin-bottom:10px;border:1px solid #dce5eb;border-radius:10px;padding:8px}#assessment-detail-dialog .ad-table td{display:grid;grid-template-columns:minmax(88px,34%) minmax(0,1fr);gap:8px;padding:6px;border:0;align-items:start}#assessment-detail-dialog .ad-table td::before{content:attr(data-label);color:#576e7b;font-size:12px}#assessment-detail-dialog .ad-note{grid-column:2;margin:0}#assessment-detail-dialog .ad-badge{justify-self:start}}
`;
