"use strict";
/* Convertitore File Bisesi Gianluca — tutte le conversioni avvengono nel browser dell'utente.
   Nessun file viene inviato a server: le librerie CDN servono solo a scaricare il codice dei programmi. */

function $(id) { return document.getElementById(id); }

var voci = [];        // file caricati: {id, file, categoria, formati:[{v,e}], formato}
var risultati = [];   // risultati pronti: {nome, blob}
var urlRisultati = []; // object URL da revocare alla prossima pulizia
var contatore = 0;
var audioCtx = null;

var ETICHETTE_CATEGORIA = {
  immagine: "Immagine", pdf: "PDF", docx: "Documento Word", markdown: "Markdown",
  html: "Pagina HTML", csv: "Tabella CSV", json: "Dati JSON", testo: "Testo",
  audio: "Audio", video: "Video", zip: "Archivio ZIP", altro: "File"
};

function estensione(nome) {
  var p = String(nome).lastIndexOf(".");
  return p >= 0 ? String(nome).slice(p + 1).toLowerCase() : "";
}
function nomeBase(nome) {
  var p = String(nome).lastIndexOf(".");
  return p > 0 ? String(nome).slice(0, p) : String(nome);
}
function formattaByte(b) {
  if (b < 1024) return b + " B";
  if (b < 1024 * 1024) return (b / 1024).toFixed(1).replace(".", ",") + " KB";
  return (b / (1024 * 1024)).toFixed(2).replace(".", ",") + " MB";
}
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function categoriaDi(file) {
  var e = estensione(file.name);
  var tipo = file.type || "";
  if (["png", "jpg", "jpeg", "webp", "bmp", "gif", "svg", "ico", "avif"].indexOf(e) >= 0 || tipo.indexOf("image/") === 0) return "immagine";
  if (e === "pdf" || tipo === "application/pdf") return "pdf";
  if (e === "docx") return "docx";
  if (e === "md" || e === "markdown") return "markdown";
  if (e === "html" || e === "htm") return "html";
  if (e === "csv") return "csv";
  if (e === "json") return "json";
  if (e === "txt" || e === "text" || e === "b64" || tipo === "text/plain") return "testo";
  if (["mp3", "wav", "ogg", "oga", "m4a", "flac", "aac"].indexOf(e) >= 0 || tipo.indexOf("audio/") === 0) return "audio";
  if (["mp4", "webm", "mov", "mkv"].indexOf(e) >= 0 || tipo.indexOf("video/") === 0) return "video";
  if (e === "zip" || tipo === "application/zip" || tipo === "application/x-zip-compressed") return "zip";
  return "altro";
}

function formatiPer(voce) {
  var cat = voce.categoria;
  var e = estensione(voce.file.name);
  var out = [];
  if (cat === "immagine") {
    out = [
      { v: "png", e: "PNG" }, { v: "jpg", e: "JPG" }, { v: "webp", e: "WebP" },
      { v: "bmp", e: "BMP" }, { v: "ico", e: "ICO (icona)" }, { v: "pdf", e: "PDF" }
    ];
  } else if (cat === "pdf") {
    out = [
      { v: "png", e: "PNG (immagine per pagina)" }, { v: "jpg", e: "JPG (immagine per pagina)" },
      { v: "txt", e: "TXT (testo estratto)" }
    ];
  } else if (cat === "docx") {
    out = [{ v: "html", e: "HTML" }, { v: "txt", e: "TXT (solo testo)" }];
  } else if (cat === "markdown") {
    out = [{ v: "html", e: "HTML" }];
  } else if (cat === "html") {
    out = [{ v: "txt", e: "TXT (solo testo)" }];
  } else if (cat === "csv") {
    out = [{ v: "json", e: "JSON" }];
  } else if (cat === "json") {
    out = [{ v: "csv", e: "CSV" }];
  } else if (cat === "testo") {
    out = [
      { v: "pdf", e: "PDF" }, { v: "html", e: "HTML" },
      { v: "da-base64", e: "File originale (decodifica Base64)" }
    ];
  } else if (cat === "audio") {
    if (e !== "wav") out.push({ v: "wav", e: "WAV" });
    if (e !== "mp3") out.push({ v: "mp3", e: "MP3" });
    if (!out.length) out.push({ v: "wav", e: "WAV" });
  } else if (cat === "video") {
    out = [{ v: "wav", e: "WAV (estrai audio)" }, { v: "mp3", e: "MP3 (estrai audio)" }];
  } else if (cat === "zip") {
    out = [{ v: "estrai", e: "Estrai i file contenuti" }];
  }
  if (cat !== "zip") out.push({ v: "base64", e: "Testo Base64 (.txt)" });
  return out;
}

/* ---------- Messaggi ---------- */
function mostraMessaggio(testo, tipo) {
  var d = document.createElement("div");
  d.className = "msg " + (tipo || "info");
  d.textContent = testo;
  $("messaggi").appendChild(d);
}
function pulisciMessaggi() { $("messaggi").innerHTML = ""; }

/* ---------- Elenco file caricati ---------- */
function aggiungiFile(lista) {
  var aggiunti = 0;
  Array.prototype.forEach.call(lista, function (f) {
    var voce = { id: ++contatore, file: f, categoria: categoriaDi(f) };
    voce.formati = formatiPer(voce);
    voce.formato = voce.formati.length ? voce.formati[0].v : "";
    voci.push(voce);
    aggiunti++;
  });
  if (aggiunti) { disegnaElenco(); pulisciMessaggi(); }
}

function disegnaElenco() {
  var box = $("elenco-file");
  box.innerHTML = "";
  voci.forEach(function (voce) {
    var riga = document.createElement("div");
    riga.className = "riga-file";
    var info = document.createElement("div");
    info.className = "info-file";
    info.innerHTML = "<div class=\"nome-file\"></div><div class=\"dettagli-file\"></div>";
    info.querySelector(".nome-file").textContent = voce.file.name;
    info.querySelector(".dettagli-file").textContent =
      ETICHETTE_CATEGORIA[voce.categoria] + " · " + formattaByte(voce.file.size);
    riga.appendChild(info);

    var sel = document.createElement("select");
    sel.setAttribute("aria-label", "Formato di arrivo per " + voce.file.name);
    voce.formati.forEach(function (f) {
      var op = document.createElement("option");
      op.value = f.v; op.textContent = "Converti in: " + f.e;
      if (f.v === voce.formato) op.selected = true;
      sel.appendChild(op);
    });
    sel.addEventListener("change", function () { voce.formato = sel.value; });
    riga.appendChild(sel);

    var rimuovi = document.createElement("button");
    rimuovi.type = "button";
    rimuovi.className = "btn-rimuovi";
    rimuovi.textContent = "Rimuovi";
    rimuovi.addEventListener("click", function () {
      voci = voci.filter(function (v) { return v.id !== voce.id; });
      disegnaElenco();
    });
    riga.appendChild(rimuovi);
    box.appendChild(riga);
  });

  var ha = voci.length > 0;
  $("pannello-opzioni").hidden = !ha;
  $("btn-converti").disabled = !ha;
  $("btn-rimuovi-tutti").hidden = !ha;
  $("btn-crea-zip").hidden = voci.length < 2;
  disegnaFormatoGlobale();
}

function disegnaFormatoGlobale() {
  var sel = $("formato-globale");
  sel.innerHTML = "";
  if (voci.length < 2) { $("riga-formato-globale").style.display = "none"; return; }
  var comuni = null;
  voci.forEach(function (voce) {
    var valori = voce.formati.map(function (f) { return f.v; });
    comuni = comuni === null ? valori.slice() : comuni.filter(function (v) { return valori.indexOf(v) >= 0; });
  });
  if (!comuni || !comuni.length) { $("riga-formato-globale").style.display = "none"; return; }
  $("riga-formato-globale").style.display = "";
  var vuoto = document.createElement("option");
  vuoto.value = ""; vuoto.textContent = "— Scegli per applicare a tutti —";
  sel.appendChild(vuoto);
  comuni.forEach(function (v) {
    var etichetta = v;
    voci[0].formati.forEach(function (f) { if (f.v === v) etichetta = f.e; });
    var op = document.createElement("option");
    op.value = v; op.textContent = etichetta;
    sel.appendChild(op);
  });
}

/* ---------- Risultati ---------- */
function pulisciRisultati() {
  risultati = [];
  urlRisultati.forEach(function (u) { URL.revokeObjectURL(u); });
  urlRisultati = [];
  $("risultati").innerHTML = "";
  $("sezione-risultati").hidden = true;
  $("btn-zip-tutto").hidden = true;
}

function stampabile(r) {
  var t = r.blob.type || "";
  var e = estensione(r.nome);
  if (t.indexOf("image/") === 0) return true;
  if (t === "application/pdf" || e === "pdf") return true;
  if (["text/html", "text/plain", "text/csv", "application/json", "text/markdown"].indexOf(t) >= 0) return true;
  if (["html", "htm", "txt", "csv", "json", "md"].indexOf(e) >= 0) return true;
  return false;
}

function disegnaRisultati() {
  var box = $("risultati");
  box.innerHTML = "";
  urlRisultati.forEach(function (u) { URL.revokeObjectURL(u); });
  urlRisultati = [];
  risultati.forEach(function (r) {
    var url = URL.createObjectURL(r.blob);
    urlRisultati.push(url);
    var riga = document.createElement("div");
    riga.className = "risultato";
    var info = document.createElement("div");
    info.className = "info-file";
    info.innerHTML = "<div class=\"nome-file\"></div><div class=\"dettagli-file\"></div>";
    info.querySelector(".nome-file").textContent = r.nome;
    info.querySelector(".dettagli-file").textContent = formattaByte(r.blob.size);
    riga.appendChild(info);

    var scarica = document.createElement("a");
    scarica.className = "btn-azione";
    scarica.href = url;
    scarica.download = r.nome;
    scarica.textContent = "⬇️ Scarica";
    riga.appendChild(scarica);

    if (stampabile(r)) {
      var stampa = document.createElement("button");
      stampa.type = "button";
      stampa.className = "btn-azione stampa";
      stampa.textContent = "🖨️ Stampa";
      stampa.addEventListener("click", function () { stampaRisultato(r); });
      riga.appendChild(stampa);
    }
    box.appendChild(riga);
  });
  $("sezione-risultati").hidden = risultati.length === 0;
  $("btn-zip-tutto").hidden = risultati.length < 2;
}

/* ---------- Stampa dei risultati ---------- */
async function stampaRisultato(r) {
  var e = estensione(r.nome);
  if (r.blob.type === "application/pdf" || e === "pdf") {
    var urlPdf = URL.createObjectURL(r.blob);
    var wPdf = window.open(urlPdf, "_blank");
    if (!wPdf) mostraMessaggio("Il browser ha bloccato la finestra di stampa: consenti le finestre popup per questo sito e riprova.", "errore");
    return;
  }
  var w = window.open("", "_blank");
  if (!w) {
    mostraMessaggio("Il browser ha bloccato la finestra di stampa: consenti le finestre popup per questo sito e riprova.", "errore");
    return;
  }
  try {
    if (r.blob.type.indexOf("image/") === 0) {
      var urlImg = URL.createObjectURL(r.blob);
      w.document.open();
      w.document.write("<!DOCTYPE html><html lang=\"it\"><head><meta charset=\"utf-8\"><title>" + escapeHtml(r.nome) +
        "</title><style>body{margin:0;text-align:center}img{max-width:100%;height:auto}</style></head><body>" +
        "<img src=\"" + urlImg + "\" alt=\"\">" +
        "<script>window.addEventListener('load',function(){setTimeout(function(){window.print()},200)})<" + "/script></body></html>");
      w.document.close();
    } else if (r.blob.type === "text/html" || e === "html" || e === "htm") {
      var testoHtml = await r.blob.text();
      w.document.open();
      w.document.write(testoHtml);
      w.document.close();
      w.focus();
      setTimeout(function () { try { w.print(); } catch (err) {} }, 400);
    } else {
      var testo = await r.blob.text();
      w.document.open();
      w.document.write("<!DOCTYPE html><html lang=\"it\"><head><meta charset=\"utf-8\"><title>" + escapeHtml(r.nome) +
        "</title></head><body><pre style=\"white-space:pre-wrap;word-break:break-word;font-family:monospace;font-size:12px\">" +
        escapeHtml(testo) + "</pre>" +
        "<script>window.addEventListener('load',function(){setTimeout(function(){window.print()},200)})<" + "/script></body></html>");
      w.document.close();
    }
  } catch (err) {
    try { w.close(); } catch (e2) {}
    mostraMessaggio("Non sono riuscito a preparare la stampa di «" + r.nome + "»: puoi scaricare il file e stamparlo dal tuo dispositivo.", "errore");
  }
}

/* ---------- Controlli librerie CDN ---------- */
function erroreLibreria(nome) {
  return new Error("La libreria «" + nome + "» non si è caricata: controlla la connessione internet e ricarica la pagina, poi riprova.");
}
function richiediJsPDF() {
  if (!window.jspdf || !window.jspdf.jsPDF) throw erroreLibreria("jsPDF");
}
function richiediJSZip() {
  if (!window.JSZip) throw erroreLibreria("JSZip");
}

/* ---------- IMMAGINI ---------- */
function caricaImmagine(file) {
  return new Promise(function (resolve, reject) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var w = img.naturalWidth || 1024;
      var h = img.naturalHeight || 1024;
      var canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      reject(new Error("il browser non riesce a leggere questa immagine: il formato potrebbe non essere supportato (per esempio AVIF su browser vecchi) o il file è danneggiato."));
    };
    img.src = url;
  });
}

function canvasApriSuBianco(canvas) {
  var c = document.createElement("canvas");
  c.width = canvas.width; c.height = canvas.height;
  var ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(canvas, 0, 0);
  return c;
}

function canvasInBlob(canvas, tipo, qualita) {
  return new Promise(function (resolve, reject) {
    canvas.toBlob(function (b) {
      if (!b) { reject(new Error("il browser non supporta la creazione di questo formato di immagine.")); return; }
      if (tipo === "image/webp" && b.type !== "image/webp") {
        reject(new Error("il browser non supporta la creazione di file WebP: prova con PNG o JPG."));
        return;
      }
      resolve(b);
    }, tipo, qualita);
  });
}

function canvasInBmp(canvas) {
  var piatto = canvasApriSuBianco(canvas);
  var w = piatto.width, h = piatto.height;
  var dati = piatto.getContext("2d").getImageData(0, 0, w, h).data;
  var riga = Math.floor((24 * w + 31) / 32) * 4;
  var dimImg = riga * h;
  var dimFile = 54 + dimImg;
  var buf = new ArrayBuffer(dimFile);
  var v = new DataView(buf);
  v.setUint8(0, 0x42); v.setUint8(1, 0x4D); // "BM"
  v.setUint32(2, dimFile, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, w, true);
  v.setInt32(22, h, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(34, dimImg, true);
  var off = 54;
  for (var y = h - 1; y >= 0; y--) {
    var inizioRiga = off;
    for (var x = 0; x < w; x++) {
      var i = (y * w + x) * 4;
      v.setUint8(off++, dati[i + 2]); // B
      v.setUint8(off++, dati[i + 1]); // G
      v.setUint8(off++, dati[i]);     // R
    }
    off = inizioRiga + riga;
  }
  return new Blob([buf], { type: "image/bmp" });
}

async function canvasInIco(canvas) {
  var dim = 64;
  var c = document.createElement("canvas");
  c.width = dim; c.height = dim;
  c.getContext("2d").drawImage(canvas, 0, 0, dim, dim);
  var png = await canvasInBlob(c, "image/png");
  var bytePng = new Uint8Array(await png.arrayBuffer());
  var buf = new ArrayBuffer(6 + 16 + bytePng.length);
  var v = new DataView(buf);
  v.setUint16(0, 0, true);
  v.setUint16(2, 1, true); // tipo: icona
  v.setUint16(4, 1, true); // numero immagini
  v.setUint8(6, dim); v.setUint8(7, dim);
  v.setUint8(8, 0); v.setUint8(9, 0);
  v.setUint16(10, 1, true);
  v.setUint16(12, 32, true);
  v.setUint32(14, bytePng.length, true);
  v.setUint32(18, 22, true);
  new Uint8Array(buf).set(bytePng, 22);
  return new Blob([buf], { type: "image/x-icon" });
}

async function immaginiInPdfUnico(elenco) {
  // elenco: [{file, base}] — crea UN solo PDF con una pagina per immagine.
  richiediJsPDF();
  var jsPDF = window.jspdf.jsPDF;
  var doc = null;
  for (var i = 0; i < elenco.length; i++) {
    var canvas = await caricaImmagine(elenco[i].file);
    var piatto = canvasApriSuBianco(canvas);
    var dataUrl = piatto.toDataURL("image/jpeg", 0.92);
    var w = piatto.width, h = piatto.height;
    var orient = w >= h ? "landscape" : "portrait";
    if (!doc) doc = new jsPDF({ unit: "px", format: [w, h], orientation: orient });
    else doc.addPage([w, h], orient);
    doc.addImage(dataUrl, "JPEG", 0, 0, w, h);
  }
  return doc.output("blob");
}

async function convertiImmagine(voce, qualita) {
  var file = voce.file, base = nomeBase(file.name), target = voce.formato;
  if (target === "pdf") {
    var blobPdf = await immaginiInPdfUnico([{ file: file, base: base }]);
    return [{ nome: base + ".pdf", blob: blobPdf }];
  }
  var canvas = await caricaImmagine(file);
  if (target === "png") return [{ nome: base + ".png", blob: await canvasInBlob(canvas, "image/png") }];
  if (target === "jpg") return [{ nome: base + ".jpg", blob: await canvasInBlob(canvasApriSuBianco(canvas), "image/jpeg", qualita) }];
  if (target === "webp") return [{ nome: base + ".webp", blob: await canvasInBlob(canvas, "image/webp", qualita) }];
  if (target === "bmp") return [{ nome: base + ".bmp", blob: canvasInBmp(canvas) }];
  if (target === "ico") return [{ nome: base + ".ico", blob: await canvasInIco(canvas) }];
  throw new Error("formato di arrivo non previsto per questa immagine.");
}

/* ---------- PDF ---------- */
async function convertiPdf(voce) {
  if (!window.pdfjsLib) throw erroreLibreria("pdf.js");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  var file = voce.file, base = nomeBase(file.name), target = voce.formato;
  var buf = await file.arrayBuffer();
  var pdf;
  try {
    pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
  } catch (e) {
    throw new Error("il browser non riesce ad aprire questo PDF: potrebbe essere protetto da password o danneggiato.");
  }
  if (target === "txt") {
    var testo = "";
    for (var p = 1; p <= pdf.numPages; p++) {
      var pagina = await pdf.getPage(p);
      var contenuto = await pagina.getTextContent();
      contenuto.items.forEach(function (it) { testo += it.str + (it.hasEOL ? "\n" : " "); });
      testo += "\n\n";
    }
    if (!testo.trim()) throw new Error("questo PDF non contiene testo leggibile (potrebbe essere fatto solo di immagini).");
    return [{ nome: base + ".txt", blob: new Blob([testo], { type: "text/plain;charset=utf-8" }) }];
  }
  var uscite = [];
  for (var n = 1; n <= pdf.numPages; n++) {
    var pg = await pdf.getPage(n);
    var viewport = pg.getViewport({ scale: 2 });
    var canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await pg.render({ canvasContext: canvas.getContext("2d"), viewport: viewport }).promise;
    var blob;
    if (target === "png") blob = await canvasInBlob(canvas, "image/png");
    else blob = await canvasInBlob(canvasApriSuBianco(canvas), "image/jpeg", 0.9);
    uscite.push({ nome: base + "-pagina-" + n + "." + target, blob: blob });
  }
  if (uscite.length === 1) return uscite;
  richiediJSZip();
  var zip = new window.JSZip();
  uscite.forEach(function (u) { zip.file(u.nome, u.blob); });
  var blobZip = await zip.generateAsync({ type: "blob" });
  return [{ nome: base + "-pagine.zip", blob: blobZip }];
}

async function testoInPdf(voce) {
  richiediJsPDF();
  var testo = await voce.file.text();
  var jsPDF = window.jspdf.jsPDF;
  var doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  var righe = doc.splitTextToSize(testo, 180);
  var y = 15;
  righe.forEach(function (r) {
    if (y > 280) { doc.addPage(); y = 15; }
    doc.text(r, 15, y);
    y += 6;
  });
  return [{ nome: nomeBase(voce.file.name) + ".pdf", blob: doc.output("blob") }];
}

/* ---------- DOCUMENTI E TESTO ---------- */
function documentoHtml(titolo, corpo) {
  return "<!DOCTYPE html>\n<html lang=\"it\">\n<head>\n<meta charset=\"utf-8\">\n<title>" + escapeHtml(titolo) +
    "</title>\n<style>body{font-family:Georgia,serif;max-width:760px;margin:2rem auto;padding:0 1rem;line-height:1.7;color:#222}table{border-collapse:collapse}td,th{border:1px solid #999;padding:4px 8px}</style>\n</head>\n<body>\n" +
    corpo + "\n</body>\n</html>";
}

async function convertiDocx(voce) {
  if (!window.mammoth) throw erroreLibreria("mammoth.js");
  var buf = await voce.file.arrayBuffer();
  var base = nomeBase(voce.file.name);
  if (voce.formato === "txt") {
    var r = await window.mammoth.extractRawText({ arrayBuffer: buf });
    return [{ nome: base + ".txt", blob: new Blob([r.value], { type: "text/plain;charset=utf-8" }) }];
  }
  var res = await window.mammoth.convertToHtml({ arrayBuffer: buf });
  return [{ nome: base + ".html", blob: new Blob([documentoHtml(base, res.value)], { type: "text/html;charset=utf-8" }) }];
}

async function convertiHtmlInTesto(voce) {
  var testoHtml = await voce.file.text();
  var doc = new DOMParser().parseFromString(testoHtml, "text/html");
  var testo = (doc.body && (doc.body.innerText || doc.body.textContent)) || "";
  testo = testo.replace(/\n{3,}/g, "\n\n").trim();
  if (!testo) throw new Error("non ho trovato testo leggibile in questa pagina HTML.");
  return [{ nome: nomeBase(voce.file.name) + ".txt", blob: new Blob([testo], { type: "text/plain;charset=utf-8" }) }];
}

async function convertiTestoInHtml(voce) {
  var testo = await voce.file.text();
  var paragrafi = testo.split(/\r?\n\s*\r?\n/).map(function (p) {
    return "<p>" + escapeHtml(p).replace(/\r?\n/g, "<br>") + "</p>";
  }).join("\n");
  var html = documentoHtml(nomeBase(voce.file.name), paragrafi);
  return [{ nome: nomeBase(voce.file.name) + ".html", blob: new Blob([html], { type: "text/html;charset=utf-8" }) }];
}

async function convertiMarkdownInHtml(voce) {
  if (!window.marked) throw erroreLibreria("marked");
  var testo = await voce.file.text();
  var corpo = window.marked.parse(testo);
  var html = documentoHtml(nomeBase(voce.file.name), corpo);
  return [{ nome: nomeBase(voce.file.name) + ".html", blob: new Blob([html], { type: "text/html;charset=utf-8" }) }];
}

function analizzaCsv(testo) {
  var primaRiga = (testo.split(/\r?\n/)[0] || "");
  var delim = (primaRiga.split(";").length > primaRiga.split(",").length) ? ";" : ",";
  var righe = [], riga = [], campo = "", virgolette = false;
  for (var i = 0; i < testo.length; i++) {
    var ch = testo[i];
    if (virgolette) {
      if (ch === '"') {
        if (testo[i + 1] === '"') { campo += '"'; i++; }
        else virgolette = false;
      } else campo += ch;
    } else if (ch === '"') virgolette = true;
    else if (ch === delim) { riga.push(campo); campo = ""; }
    else if (ch === "\n") { riga.push(campo); campo = ""; righe.push(riga); riga = []; }
    else if (ch !== "\r") campo += ch;
  }
  riga.push(campo);
  if (riga.length > 1 || riga[0] !== "") righe.push(riga);
  return righe.filter(function (r) { return !(r.length === 1 && r[0] === ""); });
}

async function convertiCsvInJson(voce) {
  var testo = await voce.file.text();
  var righe = analizzaCsv(testo);
  if (righe.length < 1) throw new Error("il file CSV sembra vuoto.");
  var intestazioni = righe[0];
  var oggetti = righe.slice(1).map(function (r) {
    var o = {};
    intestazioni.forEach(function (h, i) { o[h] = r[i] !== undefined ? r[i] : ""; });
    return o;
  });
  var json = JSON.stringify(oggetti, null, 2);
  return [{ nome: nomeBase(voce.file.name) + ".json", blob: new Blob([json], { type: "application/json;charset=utf-8" }) }];
}

function campoCsv(valore) {
  var s = valore === null || valore === undefined ? "" : (typeof valore === "object" ? JSON.stringify(valore) : String(valore));
  if (/[",\n;]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

async function convertiJsonInCsv(voce) {
  var testo = await voce.file.text();
  var dati;
  try { dati = JSON.parse(testo); }
  catch (e) { throw new Error("il file non contiene JSON valido: " + e.message); }
  if (!Array.isArray(dati)) dati = [dati];
  if (!dati.length) throw new Error("il JSON non contiene elementi da convertire.");
  var chiavi = [];
  dati.forEach(function (o) {
    if (o && typeof o === "object") Object.keys(o).forEach(function (k) { if (chiavi.indexOf(k) < 0) chiavi.push(k); });
  });
  if (!chiavi.length) { // array di valori semplici
    var semplice = "valore\n" + dati.map(function (v) { return campoCsv(v); }).join("\n");
    return [{ nome: nomeBase(voce.file.name) + ".csv", blob: new Blob([semplice], { type: "text/csv;charset=utf-8" }) }];
  }
  var righeCsv = [chiavi.map(campoCsv).join(",")];
  dati.forEach(function (o) {
    righeCsv.push(chiavi.map(function (k) { return campoCsv(o ? o[k] : ""); }).join(","));
  });
  return [{ nome: nomeBase(voce.file.name) + ".csv", blob: new Blob([righeCsv.join("\n")], { type: "text/csv;charset=utf-8" }) }];
}

function codificaBase64(voce) {
  return new Promise(function (resolve, reject) {
    var reader = new FileReader();
    reader.onload = function () {
      var risultato = String(reader.result || "");
      var b64 = risultato.indexOf(",") >= 0 ? risultato.split(",")[1] : "";
      var righe = b64.replace(/(.{76})/g, "$1\n");
      resolve([{ nome: nomeBase(voce.file.name) + ".b64.txt", blob: new Blob([righe], { type: "text/plain;charset=utf-8" }) }]);
    };
    reader.onerror = function () { reject(new Error("non sono riuscito a leggere il file per la codifica Base64.")); };
    reader.readAsDataURL(voce.file);
  });
}

var EST_DA_MIME = {
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif",
  "application/pdf": "pdf", "audio/mpeg": "mp3", "audio/wav": "wav", "text/plain": "txt",
  "text/html": "html", "application/json": "json", "application/zip": "zip"
};

async function decodificaBase64(voce) {
  var testo = (await voce.file.text()).trim();
  var mime = "application/octet-stream";
  var m = testo.match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/);
  if (m && m[3] !== undefined && (m[2] || m[1])) { mime = m[1] || mime; testo = m[3]; }
  testo = testo.replace(/\s+/g, "");
  var binario;
  try { binario = atob(testo); }
  catch (e) { throw new Error("il contenuto del file non sembra testo Base64 valido: la decodifica non è possibile."); }
  var byte = new Uint8Array(binario.length);
  for (var i = 0; i < binario.length; i++) byte[i] = binario.charCodeAt(i);
  var est = EST_DA_MIME[mime] || "bin";
  return [{ nome: nomeBase(voce.file.name).replace(/\.b64$/, "") + "-decodificato." + est, blob: new Blob([byte], { type: mime }) }];
}

/* ---------- AUDIO E VIDEO ---------- */
async function decodificaAudio(file) {
  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) throw new Error("questo browser non supporta l'elaborazione audio (Web Audio).");
  if (!audioCtx) audioCtx = new AudioCtx();
  var buf = await file.arrayBuffer();
  try {
    return await audioCtx.decodeAudioData(buf.slice(0));
  } catch (e) {
    throw new Error("il browser non riesce a leggere l'audio di questo file: il formato potrebbe non essere supportato da questo browser.");
  }
}

function bufferInWav(audioBuffer) {
  var canali = Math.min(2, audioBuffer.numberOfChannels);
  var sr = audioBuffer.sampleRate;
  var campioni = audioBuffer.length;
  var byteTotali = 44 + campioni * canali * 2;
  var buf = new ArrayBuffer(byteTotali);
  var v = new DataView(buf);
  function scriviStringa(off, s) { for (var i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); }
  scriviStringa(0, "RIFF");
  v.setUint32(4, byteTotali - 8, true);
  scriviStringa(8, "WAVE");
  scriviStringa(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, canali, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * canali * 2, true);
  v.setUint16(32, canali * 2, true);
  v.setUint16(34, 16, true);
  scriviStringa(36, "data");
  v.setUint32(40, campioni * canali * 2, true);
  var datiCanali = [];
  for (var c = 0; c < canali; c++) datiCanali.push(audioBuffer.getChannelData(c));
  var off = 44;
  for (var i = 0; i < campioni; i++) {
    for (var ch = 0; ch < canali; ch++) {
      var s = Math.max(-1, Math.min(1, datiCanali[ch][i]));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      off += 2;
    }
  }
  return new Blob([buf], { type: "audio/wav" });
}

function floatInInt16(datiFloat) {
  var out = new Int16Array(datiFloat.length);
  for (var i = 0; i < datiFloat.length; i++) {
    var s = Math.max(-1, Math.min(1, datiFloat[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  return out;
}

function bufferInMp3(audioBuffer) {
  if (!window.lamejs) throw erroreLibreria("lamejs");
  var canali = Math.min(2, audioBuffer.numberOfChannels);
  var sr = audioBuffer.sampleRate;
  var encoder = new window.lamejs.Mp3Encoder(canali, sr, 128);
  var sinistro = floatInInt16(audioBuffer.getChannelData(0));
  var destro = canali > 1 ? floatInInt16(audioBuffer.getChannelData(1)) : null;
  var parti = [];
  var blocco = 1152;
  for (var i = 0; i < sinistro.length; i += blocco) {
    var pezzo;
    if (destro) pezzo = encoder.encodeBuffer(sinistro.subarray(i, i + blocco), destro.subarray(i, i + blocco));
    else pezzo = encoder.encodeBuffer(sinistro.subarray(i, i + blocco));
    if (pezzo.length) parti.push(new Uint8Array(pezzo));
  }
  var fine = encoder.flush();
  if (fine.length) parti.push(new Uint8Array(fine));
  return new Blob(parti, { type: "audio/mpeg" });
}

async function convertiAudio(voce) {
  var audioBuffer = await decodificaAudio(voce.file);
  var base = nomeBase(voce.file.name);
  if (voce.formato === "wav") return [{ nome: base + ".wav", blob: bufferInWav(audioBuffer) }];
  if (voce.formato === "mp3") return [{ nome: base + ".mp3", blob: bufferInMp3(audioBuffer) }];
  throw new Error("formato audio di arrivo non previsto.");
}

/* ---------- ARCHIVI ZIP ---------- */
async function creaZipDaiFile() {
  richiediJSZip();
  var zip = new window.JSZip();
  var usati = {};
  voci.forEach(function (voce) {
    var nome = voce.file.name;
    if (usati[nome]) {
      var b = nomeBase(nome), e = estensione(nome);
      var n = 2;
      while (usati[b + " (" + n + ")" + (e ? "." + e : "")]) n++;
      nome = b + " (" + n + ")" + (e ? "." + e : "");
    }
    usati[nome] = true;
    zip.file(nome, voce.file);
  });
  var blob = await zip.generateAsync({ type: "blob" });
  risultati.push({ nome: "archivio.zip", blob: blob });
  disegnaRisultati();
  mostraMessaggio("Archivio ZIP creato con " + voci.length + " file: lo trovi nei risultati qui sotto.", "ok");
}

var MIME_DA_EST = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  svg: "image/svg+xml", bmp: "image/bmp", ico: "image/x-icon", pdf: "application/pdf",
  txt: "text/plain", html: "text/html", csv: "text/csv", json: "application/json",
  mp3: "audio/mpeg", wav: "audio/wav", mp4: "video/mp4", webm: "video/webm", zip: "application/zip"
};

async function estraiZip(voce) {
  richiediJSZip();
  var zip;
  try { zip = await window.JSZip.loadAsync(voce.file); }
  catch (e) { throw new Error("il browser non riesce ad aprire questo archivio ZIP: potrebbe essere danneggiato o protetto da password."); }
  var uscite = [];
  var nomi = Object.keys(zip.files);
  for (var i = 0; i < nomi.length; i++) {
    var voceZip = zip.files[nomi[i]];
    if (voceZip.dir) continue;
    var blobGrezzo = await voceZip.async("blob");
    var parti = nomi[i].split("/");
    var nomeSemplice = parti[parti.length - 1] || nomi[i];
    var tipo = MIME_DA_EST[estensione(nomeSemplice)] || "application/octet-stream";
    uscite.push({ nome: nomeSemplice, blob: new Blob([blobGrezzo], { type: tipo }) });
  }
  if (!uscite.length) throw new Error("questo archivio ZIP non contiene file da estrarre.");
  return uscite;
}

/* ---------- Flusso principale di conversione ---------- */
async function convertiVoce(voce, qualita) {
  if (voce.formato === "base64") return codificaBase64(voce);
  switch (voce.categoria) {
    case "immagine": return convertiImmagine(voce, qualita);
    case "pdf": return convertiPdf(voce);
    case "docx": return convertiDocx(voce);
    case "markdown": return convertiMarkdownInHtml(voce);
    case "html": return convertiHtmlInTesto(voce);
    case "csv": return convertiCsvInJson(voce);
    case "json": return convertiJsonInCsv(voce);
    case "testo":
      if (voce.formato === "pdf") return testoInPdf(voce);
      if (voce.formato === "html") return convertiTestoInHtml(voce);
      if (voce.formato === "da-base64") return decodificaBase64(voce);
      break;
    case "audio":
    case "video": return convertiAudio(voce);
    case "zip": return estraiZip(voce);
  }
  throw new Error("per questo tipo di file non c'è una conversione disponibile per il formato scelto.");
}

async function convertiTutto() {
  if (!voci.length) return;
  pulisciMessaggi();
  pulisciRisultati();
  var btn = $("btn-converti");
  btn.disabled = true;
  btn.textContent = "⏳ Conversione in corso…";
  var qualita = parseInt($("qualita").value, 10) / 100;

  // Le immagini da unire in un unico PDF vengono convertite insieme.
  var gruppoPdf = voci.filter(function (v) { return v.categoria === "immagine" && v.formato === "pdf"; });
  var altre = voci.filter(function (v) { return gruppoPdf.indexOf(v) < 0; });
  var ok = 0, ko = 0;

  if (gruppoPdf.length > 1) {
    try {
      var blobUnico = await immaginiInPdfUnico(gruppoPdf.map(function (v) { return { file: v.file, base: nomeBase(v.file.name) }; }));
      risultati.push({ nome: "immagini-unite.pdf", blob: blobUnico });
      ok += gruppoPdf.length;
    } catch (e) {
      gruppoPdf.forEach(function (v) { mostraMessaggio("«" + v.file.name + "»: " + e.message, "errore"); ko++; });
    }
  } else if (gruppoPdf.length === 1) {
    altre.push(gruppoPdf[0]);
  }

  for (var i = 0; i < altre.length; i++) {
    var voce = altre[i];
    try {
      var uscite = await convertiVoce(voce, qualita);
      uscite.forEach(function (u) { risultati.push(u); });
      ok++;
    } catch (e) {
      mostraMessaggio("«" + voce.file.name + "»: " + e.message, "errore");
      ko++;
    }
  }

  disegnaRisultati();
  if (ok && !ko) mostraMessaggio("Conversione completata: " + risultati.length + " file pronti da scaricare (e da stampare, dove previsto).", "ok");
  else if (ok && ko) mostraMessaggio("Conversione completata in parte: " + ok + " file convertiti, " + ko + " non riusciti (vedi i messaggi qui sopra).", "info");
  btn.disabled = false;
  btn.textContent = "🔄 Converti";
}

/* ---------- Scarica tutto ---------- */
async function scaricaTuttoZip() {
  try {
    richiediJSZip();
    var zip = new window.JSZip();
    var usati = {};
    risultati.forEach(function (r) {
      var nome = r.nome;
      if (usati[nome]) {
        var b = nomeBase(nome), e = estensione(nome), n = 2;
        while (usati[b + " (" + n + ")" + (e ? "." + e : "")]) n++;
        nome = b + " (" + n + ")" + (e ? "." + e : "");
      }
      usati[nome] = true;
      zip.file(nome, r.blob);
    });
    var blob = await zip.generateAsync({ type: "blob" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "risultati.zip";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  } catch (e) {
    mostraMessaggio(e.message, "errore");
  }
}

/* ---------- Collegamenti interfaccia ---------- */
document.addEventListener("DOMContentLoaded", function () {
  var zona = $("zona-drop");
  var input = $("input-file");
  $("btn-scegli").addEventListener("click", function () { input.click(); });
  zona.addEventListener("click", function (e) { if (e.target === zona || e.target.tagName === "P") input.click(); });
  input.addEventListener("change", function () {
    if (input.files.length) aggiungiFile(input.files);
    input.value = "";
  });
  ["dragenter", "dragover"].forEach(function (ev) {
    zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add("sopra"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.remove("sopra"); });
  });
  zona.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files.length) aggiungiFile(e.dataTransfer.files);
  });
  document.addEventListener("dragover", function (e) { e.preventDefault(); });
  document.addEventListener("drop", function (e) { e.preventDefault(); });

  $("qualita").addEventListener("input", function () { $("qualita-valore").textContent = $("qualita").value; });
  $("formato-globale").addEventListener("change", function () {
    var v = $("formato-globale").value;
    if (!v) return;
    voci.forEach(function (voce) {
      if (voce.formati.some(function (f) { return f.v === v; })) voce.formato = v;
    });
    disegnaElenco();
  });
  $("btn-converti").addEventListener("click", convertiTutto);
  $("btn-crea-zip").addEventListener("click", async function () {
    pulisciMessaggi();
    try { await creaZipDaiFile(); }
    catch (e) { mostraMessaggio(e.message, "errore"); }
  });
  $("btn-rimuovi-tutti").addEventListener("click", function () {
    voci = [];
    disegnaElenco();
  });
  $("btn-zip-tutto").addEventListener("click", scaricaTuttoZip);
});
