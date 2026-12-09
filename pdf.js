// Relatório fotográfico em PDF (jsPDF). Um bloco por apontamento, fotos em 2 colunas.
/* global jspdf */
import { dataHora } from './export.js';

// as fontes padrão do PDF usam WinAnsi: troca o que não existe nela
const SUBST = { '→': '>', '✔': '', '✋': '', '…': '...', '“': '"', '”': '"', '‘': "'", '’': "'" };
const limpa = (s) => String(s ?? '').replace(/[^\u0000-ÿ–—·]/g, (c) => SUBST[c] ?? '-');

async function bytes(blob) { return new Uint8Array(await blob.arrayBuffer()); }
function dims(blob) {
  return new Promise((res) => {
    const u = URL.createObjectURL(blob), i = new Image();
    i.onload = () => { URL.revokeObjectURL(u); res({ w: i.naturalWidth, h: i.naturalHeight }); };
    i.onerror = () => { URL.revokeObjectURL(u); res({ w: 4, h: 3 }); };
    i.src = u;
  });
}

export async function buildPdf(items, meta) {
  const { jsPDF } = jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const W = 210, H = 297, M = 12, CW = W - 2 * M, GAP = 6;
  const AZUL = [11, 79, 156], CINZA = [90, 98, 110];
  let y = 0;

  const cabecalho = () => {
    doc.setFillColor(...AZUL); doc.rect(0, 0, W, 14, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text('KM Leste  -  Relatório fotográfico', M, 9.3);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    doc.text(limpa([meta.nome, meta.lote].filter(Boolean).join('  ·  ')), W - M, 9.3, { align: 'right' });
    doc.setTextColor(20, 23, 28);
    y = 21;
  };
  const novaPagina = () => { doc.addPage(); cabecalho(); };
  const cabe = (h) => { if (y + h > H - 14) novaPagina(); };

  cabecalho();
  // resumo
  const datas = items.map((i) => i.ap.criado).sort();
  const nf = items.reduce((s, i) => s + i.fotos.length, 0);
  const d0 = datas.length ? dataHora(datas[0]).data : '', d1 = datas.length ? dataHora(datas[datas.length - 1]).data : '';
  doc.setFontSize(10); doc.setTextColor(...CINZA);
  doc.text(limpa(`${items.length} apontamento(s)  ·  ${nf} foto(s)  ·  ${d0 === d1 ? d0 : d0 + ' a ' + d1}  ·  gerado em ${meta.quando}`), M, y);
  y += 7;

  for (const { ap, fotos } of items) {
    const { data, hora } = dataHora(ap.criado);
    const titulo = limpa([ap.codigo, ap.tipo, ap.grav].filter(Boolean).join('  ·  '));
    const l2 = limpa(ap.rodovia ? [`${ap.rodovia}  km ${ap.kmTxt}`, ap.sentidoTxt, ap.pista, ap.lado && 'Lado ' + ap.lado].filter(Boolean).join('  ·  ') : 'Fora das rodovias cadastradas');
    const l3 = limpa([ap.trecho && 'Trecho ' + ap.trecho, ap.area && 'Área ' + ap.area, `${data} ${hora}`, `${ap.lat.toFixed(6)}, ${ap.lon.toFixed(6)}`].filter(Boolean).join('  ·  '));
    doc.setFontSize(9.5);
    const obs = ap.obs ? doc.splitTextToSize(limpa('Obs.: ' + ap.obs), CW - 6) : [];
    const blocoTxt = 6.5 + 5 + 5 + obs.length * 4.4 + 3;

    // altura da primeira linha de fotos, para não separar o texto da foto
    const colW = (CW - GAP) / 2;
    const fd = [];
    for (const f of fotos) fd.push(f.w && f.h ? { w: f.w, h: f.h } : await dims(f.blob));
    const altura = (d) => Math.min(colW * d.h / d.w, 100);
    const primeira = fd.length ? Math.max(...fd.slice(0, 2).map(altura)) + 4 : 0;
    cabe(blocoTxt + primeira);

    // faixa do título
    doc.setFillColor(242, 183, 5); doc.rect(M, y - 4.6, 1.6, blocoTxt - 1.5, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(20, 23, 28);
    doc.text(titulo, M + 4, y); y += 5.5;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text(l2, M + 4, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...CINZA);
    doc.text(l3, M + 4, y);
    const wl3 = doc.getTextWidth(l3);
    doc.setTextColor(...AZUL);
    doc.textWithLink('  ver no mapa', M + 4 + wl3, y, { url: `https://www.google.com/maps?q=${ap.lat},${ap.lon}` });
    y += 4.6;
    if (obs.length) { doc.setTextColor(20, 23, 28); doc.setFontSize(9.5); doc.text(obs, M + 4, y); y += obs.length * 4.4; }
    y += 2;

    // fotos em 2 colunas
    for (let i = 0; i < fotos.length; i += 2) {
      const par = fd.slice(i, i + 2);
      const h = Math.max(...par.map(altura));
      cabe(h + 4);
      for (let k = 0; k < par.length; k++) {
        const d = par[k];
        let w = colW, hh = colW * d.h / d.w;
        if (hh > 100) { hh = 100; w = hh * d.w / d.h; }
        const x = M + k * (colW + GAP) + (colW - w) / 2;
        doc.addImage(await bytes(fotos[i + k].blob), 'JPEG', x, y, w, hh, undefined, 'NONE');
      }
      y += h + 4;
    }
    if (!fotos.length) {
      doc.setFontSize(9); doc.setTextColor(...CINZA); doc.text('(sem fotos)', M + 4, y + 1); y += 5;
    }
    y += 4;
    doc.setDrawColor(217, 221, 227); doc.line(M, y - 3, W - M, y - 3);
  }

  // rodapé com numeração
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...CINZA);
    doc.text(`Página ${p} de ${n}`, W - M, H - 6, { align: 'right' });
    doc.text('Fotos carimbadas pelo app KM Leste (rodovia, km, sentido, data e coordenadas)', M, H - 6);
  }
  return doc.output('blob');
}
