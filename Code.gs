/**
 * Captura de leads de la landing — Google Apps Script (gratis).
 *
 * Qué hace cada vez que alguien envía el formulario:
 *   1. Comprueba los datos (y descarta bots en silencio).
 *   2. Guarda una fila en la pestaña "Leads" de esta hoja de Google.
 *   3. Te manda un email con un botón para abrir WhatsApp con ese contacto.
 *
 * Configuración: ver SETUP.md. Ejecuta setup() una vez antes de publicar.
 */

// ── Ajustes ─────────────────────────────────────────────
const BRAND = 'Tu Marca';          // cámbialo cuando elijáis nombre
const SENDER_NAME = 'Laura';       // quien escribe al lead por WhatsApp
const SHEET_NAME = 'Leads';
const MAX_LEADS_PER_HOUR = 30;     // freno contra avalanchas de spam
const MIN_FILL_MS = 3000;          // un humano tarda más de 3 s en rellenar
const VOLUMES = ['Menos de 100', 'Entre 100 y 300', 'Más de 300'];
const HEADERS = ['Fecha', 'Clínica', 'WhatsApp', 'Citas/mes', 'Consentimiento',
                 'Origen', 'Página', 'Estado', 'Notas'];

// ── Ejecutar UNA vez a mano (menú ▶ Ejecutar → setup) ────
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  sheet.getRange('C:C').setNumberFormat('@'); // teléfonos como texto
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ALERT_EMAIL')) {
    props.setProperty('ALERT_EMAIL', Session.getEffectiveUser().getEmail());
  }
  console.log('Listo. Las alertas irán a: ' + props.getProperty('ALERT_EMAIL'));
}

// ── El formulario envía aquí ─────────────────────────────
function doPost(e) {
  try {
    const p = (e && e.parameter) || {};

    // Bots: fingimos éxito para que no reintenten, pero no guardamos nada.
    if (p.website) return json({ ok: true });
    if (!(Number(p.elapsed_ms) >= MIN_FILL_MS)) return json({ ok: true });

    const lead = {
      biz: clean(p.biz, 120),
      phone: normalizePhone(p.phone),
      volume: VOLUMES.indexOf(p.volume) >= 0 ? p.volume : '',
      source: clean(p.source, 80),
      page: clean(p.page, 300),
    };
    if (p.consent !== 'yes') return json({ ok: false, error: 'consent' });
    if (!lead.biz || !lead.phone || !lead.volume) return json({ ok: false, error: 'invalid' });

    const cache = CacheService.getScriptCache();
    if (cache.get('lead-' + lead.phone)) return json({ ok: true }); // duplicado reciente

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const hourKey = 'count-' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHH');
      const count = Number(cache.get(hourKey) || 0);
      if (count >= MAX_LEADS_PER_HOUR) return json({ ok: false, error: 'busy' });
      cache.put(hourKey, String(count + 1), 3600);

      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
      if (!sheet) throw new Error('Falta la pestaña "' + SHEET_NAME + '": ejecuta setup()');
      sheet.appendRow([
        Utilities.formatDate(new Date(), 'Europe/Madrid', 'yyyy-MM-dd HH:mm'),
        lead.biz, lead.phone, lead.volume, 'Sí (formulario web)',
        lead.source, lead.page, 'Nuevo', '',
      ]);
      cache.put('lead-' + lead.phone, '1', 600);
    } finally {
      lock.releaseLock();
    }

    notify(lead);
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: 'server' });
  }
}

// Abrir la URL en el navegador debe mostrar esto (sirve para comprobar).
function doGet() {
  return ContentService.createTextOutput('OK: el formulario de leads está activo.');
}

// ── Ayudantes ────────────────────────────────────────────
function notify(lead) {
  const to = PropertiesService.getScriptProperties().getProperty('ALERT_EMAIL');
  if (!to) return;
  const text = 'Hola, soy ' + SENDER_NAME + ' de ' + BRAND + '. Gracias por pedir la auditoría de ' +
               lead.biz + '. ¿Te viene bien que te escriba ahora 2 minutos para concretar?';
  const wa = 'https://wa.me/' + lead.phone.replace('+', '') + '?text=' + encodeURIComponent(text);
  try {
    MailApp.sendEmail({
      to: to,
      subject: '🔔 Nuevo lead: ' + lead.biz + ' (' + lead.volume + ' citas/mes)',
      htmlBody:
        '<p><b>' + esc(lead.biz) + '</b> ha pedido la auditoría.</p>' +
        '<p>WhatsApp: ' + esc(lead.phone) + '<br>Citas/mes: ' + esc(lead.volume) +
        '<br>Origen: ' + esc(lead.source || 'directo') + '</p>' +
        '<p><a href="' + esc(wa) + '" style="display:inline-block;padding:12px 20px;' +
        'background:#25D366;color:#000;border-radius:999px;text-decoration:none;font-weight:600">' +
        'Escribirle por WhatsApp ahora</a></p>' +
        '<p style="color:#666">Cuanto antes respondas, más probable es que conteste.</p>',
    });
  } catch (err) {
    console.error('No se pudo enviar el email: ' + err); // el lead ya está guardado
  }
}

// Texto limpio, corto y sin fórmulas (evita inyección en la hoja).
function clean(v, max) {
  let s = String(v == null ? '' : v)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

// Devuelve +34XXXXXXXXX o '' si no parece un número válido.
function normalizePhone(v) {
  let d = String(v == null ? '' : v).replace(/[^\d+]/g, '');
  if (d.indexOf('00') === 0) d = '+' + d.slice(2);
  if (d.charAt(0) !== '+') d = /^[6789]\d{8}$/.test(d) ? '+34' + d : '+' + d;
  d = '+' + d.slice(1).replace(/\D/g, '');
  return /^\+\d{9,15}$/.test(d) ? d : '';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
