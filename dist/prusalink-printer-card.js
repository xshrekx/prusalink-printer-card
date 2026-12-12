/*
 * Printer Card for PrusaLink: a Home Assistant dashboard card
 * https://github.com/artech-lab/prusalink-printer-card
 *
 * Unofficial community project, not affiliated with, endorsed, sponsored or
 * supported by Prusa Research. A dashboard card for 3D printers connected
 * through the PrusaLink integration: status, live camera and job preview, progress, remaining time
 * and estimated end, nozzle and bed temperature charts, fans, material,
 * an optional section with the material slots of a filament changer (MMU),
 * an optional nozzle section (diameter, hardened tip, high flow) and pause / resume / continue / cancel buttons.
 *
 * Works out of the box: the card finds the PrusaLink printer and all of its
 * entities by itself, in any language. Every entity can still be overridden.
 *
 * Copyright (C) 2026 The prusalink-printer-card contributors
 *
 * This program is free software: you can redistribute it and/or modify it
 * under the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version. This program is distributed in the hope that it will be
 * useful, but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General
 * Public License for more details: <https://www.gnu.org/licenses/>.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The source is UTF-8 (no BOM, LF). Invisible or special-whitespace characters
 * are written as \u escapes with a comment; `npm test` checks the encoding.
 */

const PPC_VERSION = "1.1.0";
const PPC_TAG = "prusalink-printer-card";
const PPC_EDITOR_TAG = PPC_TAG + "-editor";
const PPC_REPO_URL = "https://github.com/artech-lab/prusalink-printer-card";
const PPC_PLATFORM = "prusalink";
/* Display name and description in the card picker. The tag, the file name and
   the console prefix stay "prusalink-printer-card" for existing installations. */
const PPC_CARD_NAME = "Printer Card for PrusaLink";
const PPC_CARD_DESCRIPTION = "Unofficial community card for 3D printers connected through the PrusaLink integration, " +
  "with optional MMU and nozzle data from the Prusa Connect (on-premise) integration: camera, progress, " +
  "temperatures and job controls.";
const PPC_BANNER_COLOR = "#03a9f4";
const PPC_DEG = "°";
const PPC_ARROW = "→";
const PPC_DOT = "·";
const PPC_DASH = "—";
const PPC_MEDIA_REFRESH = 5000;
const PPC_HISTORY_REFRESH = 60000;

const PPC_DEFAULTS = {
  hours_to_show: 3,
  show_media: true,
  show_charts: true,
  show_details: true,
  show_actions: true,
  show_materials: true,
  show_nozzle: true
};

/* Entities created by the PrusaLink integration, found through their
   translation key, which does not depend on the language or on renames. */
const PPC_ENTITIES = {
  status: ["sensor", "printer_state"],
  progress: ["sensor", "progress"],
  file: ["sensor", "filename"],
  material: ["sensor", "material"],
  speed: ["sensor", "print_speed"],
  start: ["sensor", "print_start"],
  finish: ["sensor", "print_finish"],
  nozzle: ["sensor", "nozzle_temperature"],
  nozzle_target: ["sensor", "nozzle_target_temperature"],
  bed: ["sensor", "heatbed_temperature"],
  bed_target: ["sensor", "heatbed_target_temperature"],
  fan_print: ["sensor", "fan_print"],
  fan_hotend: ["sensor", "fan_hotend"],
  nozzle_diameter: ["sensor", "nozzle_diameter"],
  preview: ["camera", "job_preview"],
  pause: ["button", "pause_job"],
  resume: ["button", "resume_job"],
  continue: ["button", "continue_job"],
  cancel: ["button", "cancel_job"]
};
/* Entities that do not belong to PrusaLink: optional, never discovered. */
const PPC_EXTRA_ENTITIES = ["camera", "energy"];

const PPC_STATES = {
  printing: ["var(--blue-color, #2196f3)", "mdi:printer-3d-nozzle"],
  paused: ["var(--orange-color, #ff9800)", "mdi:pause-circle-outline"],
  finished: ["var(--green-color, #4caf50)", "mdi:check-circle-outline"],
  idle: ["var(--grey-color, #9e9e9e)", "mdi:power-sleep"],
  ready: ["var(--cyan-color, #00bcd4)", "mdi:check"],
  busy: ["var(--amber-color, #ffc107)", "mdi:cog-outline"],
  stopped: ["var(--orange-color, #ff9800)", "mdi:stop-circle-outline"],
  error: ["var(--red-color, #f44336)", "mdi:alert-circle-outline"],
  attention: ["var(--red-color, #f44336)", "mdi:alert-outline"],
  unavailable: ["var(--disabled-text-color, #9e9e9e)", "mdi:lan-disconnect"],
  unknown: ["var(--disabled-text-color, #9e9e9e)", "mdi:help-circle-outline"]
};
const PPC_JOB_STATES = ["printing", "paused", "attention"];

/* Material slots (MMU): state -> [colour, label key], in priority order. */
const PPC_SLOT_STATES = {
  error: ["var(--error-color, #db4437)", "slot_error"],
  feeding: ["var(--warning-color, #ffa600)", "slot_feeding"],
  active: ["var(--success-color, #4caf50)", "slot_in_use"],
  loaded: ["var(--info-color, #03a9f4)", "slot_ready"],
  empty: ["var(--disabled-color, #6f6f6f)", "slot_empty"],
  unavailable: ["var(--disabled-color, #6f6f6f)", "slot_unavailable"]
};
/* Slots that hold a material, counted in "N of T slots loaded". */
const PPC_SLOT_LOADED = ["error", "feeding", "active", "loaded"];
/* States that mean "no value" for a material or a feeder operation. */
const PPC_BLANK = ["", "unknown", "none", "null", "---"];
/* Options of the materials section, edited outside the main ha-form. */
const PPC_MAT_KEYS = ["show_materials", "feeder_entity", "materials"];
const PPC_SLOT_KEYS = ["material_entity", "active_entity", "name"];

/* Nozzle section: options edited in their own panel, never discovered. */
const PPC_NOZ_KEYS = ["show_nozzle", "nozzle_diameter_entity", "nozzle_hardened_entity", "nozzle_high_flow_entity"];
/* Entity id shape of a tool, e.g. sensor.<base>_tool_1_nozzle_diameter: used
   only by the editor to propose the two other entities. */
const PPC_NOZ_TWINS = {
  nozzle_diameter_entity: ["sensor", "nozzle_diameter"],
  nozzle_hardened_entity: ["binary_sensor", "hardened_nozzle"],
  nozzle_high_flow_entity: ["binary_sensor", "high_flow_nozzle"]
};
/* Diameter scale: [diameter in mm, dot size in px]. */
const PPC_NOZ_SIZES = [[0.25, 4], [0.4, 6], [0.6, 8], [0.8, 10]];
/* Job preview: limits of its aspect ratio (width / height). */
const PPC_PV_MIN = [4, 5];
const PPC_PV_MAX = [21, 9];

/* ------------------------------------------------------------------ */
/* Localization                                                        */
/* ------------------------------------------------------------------ */

const PPC_I18N = {
  en: {
    state_printing: "Printing",
    state_paused: "Paused",
    state_finished: "Finished",
    state_idle: "Idle",
    state_ready: "Ready",
    state_busy: "Busy",
    state_stopped: "Stopped",
    state_error: "Error",
    state_attention: "Attention",
    state_unavailable: "Unavailable",
    state_unknown: "Unknown",
    started_at: "started at {time}",
    preview: "Preview",
    no_image: "No image available",
    nozzle: "Nozzle",
    bed: "Bed",
    current: "Current",
    target: "Target",
    remaining: "Remaining",
    finish: "Ends at",
    any_moment: "any moment",
    material: "Material",
    speed: "Speed",
    fan_print: "Print fan",
    fan_hotend: "Hotend fan",
    fan_off: "Off",
    nozzle_diameter: "Nozzle Ø",
    energy: "Energy",
    pause: "Pause",
    resume: "Resume",
    continue: "Continue",
    cancel: "Cancel",
    confirm: "Confirm?",
    dur_min: "{m} min",
    dur_hours: "{h}h {m}m",
    dur_days: "{d}d {h}h",
    materials: "Materials",
    temperatures: "Temperatures",
    details: "Details",
    slot: "Slot {name}",
    slot_in_use: "In use",
    slot_ready: "Ready",
    slot_empty: "Empty",
    slot_feeding: "Loading",
    slot_error: "Error",
    slot_unavailable: "Unavailable",
    loaded_count: "{n} of {t} slots loaded",
    diameter: "Diameter",
    diameter_unknown: "diameter unknown",
    tip: "Tip",
    flow: "Flow",
    hardened: "Hardened",
    standard: "Standard",
    abrasive_ok: "CF / GF ok",
    no_abrasive: "No abrasives",
    high_flow: "High-flow",
    high_rate: "High flow rate",
    normal_rate: "Normal flow rate",
    tip_standard: "Standard tip",
    tip_unknown: "Tip unknown",
    flow_standard: "Standard flow",
    flow_unknown: "Flow unknown",
    nozzle_summary: "Nozzle {items}",
    not_found: "No PrusaLink printer found",
    not_found_hint: "Add the PrusaLink integration, or pick the printer in the card editor.",
    ed_device: "Printer",
    ed_name: "Name",
    ed_subtitle: "Subtitle",
    ed_camera_entity: "Live camera",
    ed_energy_entity: "Energy sensor",
    ed_hours_to_show: "Hours shown in the charts",
    ed_display: "Display",
    ed_show_media: "Camera and job preview",
    ed_show_charts: "Temperature charts",
    ed_show_details: "Details",
    ed_show_actions: "Action buttons",
    ed_entities: "Entities (advanced)",
    ed_entities_hint: "Leave empty to use the entities of the selected printer.",
    ed_status_entity: "Printer status",
    ed_progress_entity: "Progress",
    ed_file_entity: "File name",
    ed_material_entity: "Material",
    ed_speed_entity: "Print speed",
    ed_start_entity: "Print start",
    ed_finish_entity: "Print finish",
    ed_nozzle_entity: "Nozzle temperature",
    ed_nozzle_target_entity: "Nozzle target",
    ed_bed_entity: "Bed temperature",
    ed_bed_target_entity: "Bed target",
    ed_fan_print_entity: "Print fan",
    ed_fan_hotend_entity: "Hotend fan",
    ed_nozzle_diameter_entity: "Nozzle diameter",
    ed_preview_entity: "Job preview",
    ed_pause_entity: "Pause button",
    ed_resume_entity: "Resume button",
    ed_continue_entity: "Continue button",
    ed_cancel_entity: "Cancel button",
    ed_materials: "Materials (MMU slots)",
    ed_materials_hint: "Pick the entities of every slot by hand, for example the slot sensors of the Prusa Connect (on-premise) integration, installed separately. PrusaLink does not provide them.",
    ed_show_materials: "Show the materials",
    ed_feeder_entity: "Feeder operation (optional)",
    ed_active_entity: "Active slot (optional)",
    ed_add_slot: "Add slot",
    ed_move_up: "Move up",
    ed_move_down: "Move down",
    ed_remove: "Remove",
    ed_nozzle: "Nozzle",
    ed_nozzle_hint: "Pick the entities by hand, for example the tool sensors of the Prusa Connect (on-premise) integration, installed separately. The diameter chosen here is also used by the nozzle diameter tile of the details.",
    ed_show_nozzle: "Show the nozzle",
    ed_nozzle_hardened_entity: "Hardened nozzle (binary sensor)",
    ed_nozzle_high_flow_entity: "High-flow nozzle (binary sensor)"
  },
  it: {
    state_printing: "In stampa",
    state_paused: "In pausa",
    state_finished: "Completata",
    state_idle: "Inattiva",
    state_ready: "Pronta",
    state_busy: "Occupata",
    state_stopped: "Interrotta",
    state_error: "Errore",
    state_attention: "Attenzione",
    state_unavailable: "Non disponibile",
    state_unknown: "Sconosciuto",
    started_at: "avviata alle {time}",
    preview: "Anteprima",
    no_image: "Nessuna immagine disponibile",
    nozzle: "Ugello",
    bed: "Piano",
    current: "Attuale",
    target: "Target",
    remaining: "Rimanente",
    finish: "Fine stimata",
    any_moment: "a momenti",
    material: "Materiale",
    speed: "Velocità",
    fan_print: "Vent. stampa",
    fan_hotend: "Vent. hotend",
    fan_off: "Ferma",
    nozzle_diameter: "Ugello Ø",
    energy: "Energia",
    pause: "Pausa",
    resume: "Riprendi",
    continue: "Continua",
    cancel: "Annulla",
    confirm: "Confermi?",
    dur_min: "{m} min",
    dur_hours: "{h}h {m}m",
    dur_days: "{d}g {h}h",
    materials: "Materiali",
    temperatures: "Temperature",
    details: "Dettagli",
    slot: "Slot {name}",
    slot_in_use: "In uso",
    slot_ready: "Pronto",
    slot_empty: "Vuoto",
    slot_feeding: "Carico-scarico",
    slot_error: "Errore",
    slot_unavailable: "Non disponibile",
    loaded_count: "{n} di {t} slot caricati",
    diameter: "Diametro",
    diameter_unknown: "diametro non noto",
    tip: "Punta",
    flow: "Flusso",
    hardened: "Indurito",
    standard: "Standard",
    abrasive_ok: "CF / GF ok",
    no_abrasive: "No abrasivi",
    high_flow: "High-flow",
    high_rate: "Portata alta",
    normal_rate: "Portata normale",
    tip_standard: "Punta standard",
    tip_unknown: "Punta non nota",
    flow_standard: "Flusso standard",
    flow_unknown: "Flusso non noto",
    nozzle_summary: "Ugello {items}",
    not_found: "Nessuna stampante PrusaLink trovata",
    not_found_hint: "Aggiungi l'integrazione PrusaLink o scegli la stampante nell'editor della card.",
    ed_device: "Stampante",
    ed_name: "Nome",
    ed_subtitle: "Sottotitolo",
    ed_camera_entity: "Camera live",
    ed_energy_entity: "Sensore energia",
    ed_hours_to_show: "Ore mostrate nei grafici",
    ed_display: "Visualizzazione",
    ed_show_media: "Camera e anteprima del lavoro",
    ed_show_charts: "Grafici delle temperature",
    ed_show_details: "Dettagli",
    ed_show_actions: "Pulsanti di azione",
    ed_entities: "Entità (avanzate)",
    ed_entities_hint: "Lascia vuoto per usare le entità della stampante selezionata.",
    ed_status_entity: "Stato della stampante",
    ed_progress_entity: "Progresso",
    ed_file_entity: "Nome del file",
    ed_material_entity: "Materiale",
    ed_speed_entity: "Velocità di stampa",
    ed_start_entity: "Inizio stampa",
    ed_finish_entity: "Fine stampa",
    ed_nozzle_entity: "Temperatura ugello",
    ed_nozzle_target_entity: "Target ugello",
    ed_bed_entity: "Temperatura piano",
    ed_bed_target_entity: "Target piano",
    ed_fan_print_entity: "Ventola di stampa",
    ed_fan_hotend_entity: "Ventola hotend",
    ed_nozzle_diameter_entity: "Diametro ugello",
    ed_preview_entity: "Anteprima del lavoro",
    ed_pause_entity: "Pulsante pausa",
    ed_resume_entity: "Pulsante riprendi",
    ed_continue_entity: "Pulsante continua",
    ed_cancel_entity: "Pulsante annulla",
    ed_materials: "Materiali (slot MMU)",
    ed_materials_hint: "Scegli a mano le entità di ogni slot, ad esempio i sensori degli slot dell'integrazione Prusa Connect (on-premise), da installare a parte. PrusaLink non li fornisce.",
    ed_show_materials: "Mostra i materiali",
    ed_feeder_entity: "Operazione del caricatore (facoltativa)",
    ed_active_entity: "Slot attivo (facoltativo)",
    ed_add_slot: "Aggiungi slot",
    ed_move_up: "Sposta su",
    ed_move_down: "Sposta giù",
    ed_remove: "Elimina",
    ed_nozzle: "Ugello",
    ed_nozzle_hint: "Scegli a mano le entità, ad esempio i sensori dell'utensile dell'integrazione Prusa Connect (on-premise), da installare a parte. Il diametro scelto qui vale anche per il riquadro del diametro ugello nei dettagli.",
    ed_show_nozzle: "Mostra l'ugello",
    ed_nozzle_hardened_entity: "Ugello indurito (sensore binario)",
    ed_nozzle_high_flow_entity: "Ugello high-flow (sensore binario)"
  },
  de: {
    state_printing: "Druckt",
    state_paused: "Pausiert",
    state_finished: "Abgeschlossen",
    state_idle: "Leerlauf",
    state_ready: "Bereit",
    state_busy: "Beschäftigt",
    state_stopped: "Angehalten",
    state_error: "Fehler",
    state_attention: "Achtung",
    state_unavailable: "Nicht verfügbar",
    state_unknown: "Unbekannt",
    started_at: "gestartet um {time}",
    preview: "Vorschau",
    no_image: "Kein Bild verfügbar",
    nozzle: "Düse",
    bed: "Bett",
    current: "Aktuell",
    target: "Ziel",
    remaining: "Verbleibend",
    finish: "Erwartetes Ende",
    any_moment: "jeden Moment",
    material: "Material",
    speed: "Geschwindigkeit",
    fan_print: "Drucklüfter",
    fan_hotend: "Hotend-Lüfter",
    fan_off: "Aus",
    nozzle_diameter: "Düse \u00d8",
    energy: "Energie",
    pause: "Pause",
    resume: "Wiederaufnehmen",
    continue: "Fortsetzen",
    cancel: "Abbrechen",
    confirm: "Bestätigen",
    dur_min: "{m} min",
    dur_hours: "{h}h {m}m",
    dur_days: "{d}T {h}h",
    materials: "Materialien",
    temperatures: "Temperaturen",
    details: "Details",
    slot: "Slot {name}",
    slot_in_use: "In Verwendung",
    slot_ready: "Bereit",
    slot_empty: "Leer",
    slot_feeding: "Wird geladen",
    slot_error: "Fehler",
    slot_unavailable: "Nicht verfügbar",
    loaded_count: "{n} von {t} Slots geladen",
    diameter: "Durchmesser",
    diameter_unknown: "Durchmesser unbekannt",
    tip: "Spitze",
    flow: "Durchfluss",
    hardened: "Gehärtet",
    standard: "Standard",
    abrasive_ok: "CF / GF ok",
    no_abrasive: "Kein CF / GF",
    high_flow: "High-Flow",
    high_rate: "Hoher Durchfluss",
    normal_rate: "Normaler Durchfluss",
    tip_standard: "Standardspitze",
    tip_unknown: "Spitze unbekannt",
    flow_standard: "Standard-Durchfluss",
    flow_unknown: "Durchfluss unbekannt",
    nozzle_summary: "Düse {items}",
    not_found: "Kein PrusaLink-Drucker gefunden",
    not_found_hint: "Füge die PrusaLink-Integration hinzu oder wähle den Drucker im Karteneditor aus.",
    ed_device: "Drucker",
    ed_name: "Name",
    ed_subtitle: "Untertitel",
    ed_camera_entity: "Live-Kamera",
    ed_energy_entity: "Energiesensor",
    ed_hours_to_show: "In den Diagrammen angezeigte Stunden",
    ed_display: "Anzeige",
    ed_show_media: "Kamera und Auftragsvorschau",
    ed_show_charts: "Temperaturdiagramme",
    ed_show_details: "Details",
    ed_show_actions: "Aktionsschaltflächen",
    ed_entities: "Entitaeten (erweitert)",
    ed_entities_hint: "Leer lassen, um die Entitäten des ausgewählten Druckers zu verwenden.",
    ed_status_entity: "Druckerstatus",
    ed_progress_entity: "Fortschritt",
    ed_file_entity: "Dateiname",
    ed_material_entity: "Material",
    ed_speed_entity: "Druckgeschwindigkeit",
    ed_start_entity: "Druckstart",
    ed_finish_entity: "Druckende",
    ed_nozzle_entity: "Düsentemperatur",
    ed_nozzle_target_entity: "Düsen-Zieltemperatur",
    ed_bed_entity: "Betttemperatur",
    ed_bed_target_entity: "Bett-Zieltemperatur",
    ed_fan_print_entity: "Drucklüfter",
    ed_fan_hotend_entity: "Hotend-Lüfter",
    ed_nozzle_diameter_entity: "Düsendurchmesser",
    ed_preview_entity: "Auftragsvorschau",
    ed_pause_entity: "Taste Pause",
    ed_resume_entity: "Taste Wiederaufnehmen",
    ed_continue_entity: "Taste Fortsetzen",
    ed_cancel_entity: "Taste Abbrechen",
    ed_materials: "Materialien (MMU-Slots)",
    ed_materials_hint: "Wähle die Entitäten jedes Slots manuell aus, zum Beispiel die Slot-Sensoren der separat installierten Integration Prusa Connect (on-premise). PrusaLink stellt sie nicht bereit.",
    ed_show_materials: "Materialien anzeigen",
    ed_feeder_entity: "Zuführung (optional)",
    ed_active_entity: "Aktiver Slot (optional)",
    ed_add_slot: "Slot hinzufügen",
    ed_move_up: "Nach oben",
    ed_move_down: "Nach unten",
    ed_remove: "Entfernen",
    ed_nozzle: "Düse",
    ed_nozzle_hint: "Wähle die Entitäten manuell aus, zum Beispiel die Werkzeugsensoren der separat installierten Integration Prusa Connect (on-premise). Der hier gewählte Durchmesser gilt auch für die Kachel Düsendurchmesser in den Details.",
    ed_show_nozzle: "Düse anzeigen",
    ed_nozzle_hardened_entity: "Gehärtete Düse (Binärsensor)",
    ed_nozzle_high_flow_entity: "High-Flow-Düse (Binärsensor)"
  }
};

function ppcLang(hass) {
  let raw = "";
  if (hass && hass.locale && hass.locale.language) raw = hass.locale.language;
  else if (hass && hass.language) raw = hass.language;
  else if (typeof navigator !== "undefined" && navigator.language) raw = navigator.language;
  const base = String(raw).toLowerCase().split(/[-_]/)[0];
  return PPC_I18N[base] ? base : "en";
}

/* BCP 47 locale used for numbers, dates and times. */
function ppcLocale(hass) {
  const raw = (hass && hass.locale && hass.locale.language) || (hass && hass.language) ||
    (typeof navigator !== "undefined" && navigator.language) || "en";
  return String(raw).replace("_", "-");
}

function ppcT(lang, key, vars) {
  const dict = PPC_I18N[lang] || PPC_I18N.en;
  let s = dict[key];
  if (s === undefined) s = PPC_I18N.en[key];
  if (s === undefined) return key;
  if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(String(vars[k])); });
  return s;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function ppcEsc(v) {
  return String(v).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
  });
}

function ppcNum(hass, id) {
  const s = id && hass.states[id];
  if (!s) return null;
  const n = parseFloat(s.state);
  return isNaN(n) ? null : n;
}

function ppcStr(hass, id) {
  const s = id && hass.states[id];
  if (!s || s.state === "unavailable" || s.state === "unknown" || s.state === "") return null;
  return s.state;
}

function ppcUnit(hass, id, fallback) {
  const s = id && hass.states[id];
  return (s && s.attributes && s.attributes.unit_of_measurement) || fallback;
}

/* A button entity is "unknown" until it is pressed for the first time, but it
   can be pressed: only "unavailable" (or a missing entity) disables it. */
function ppcButtonOk(hass, id) {
  const s = id && hass.states[id];
  return !!s && s.state !== "unavailable";
}

function ppcFormatNumber(locale, value, digits) {
  try {
    return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  } catch (e) {
    return Number(value).toFixed(digits);
  }
}

function ppcDecimals(value) {
  const s = String(value);
  const i = s.indexOf(".");
  return i < 0 ? 0 : Math.min(3, s.length - i - 1);
}

function ppcDuration(lang, ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return ppcT(lang, "dur_min", { m: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h < 24) return ppcT(lang, "dur_hours", { h: h, m: (m < 10 ? "0" : "") + m });
  return ppcT(lang, "dur_days", { d: Math.floor(h / 24), h: h % 24 });
}

function ppcTimeOptions(hass) {
  const o = { hour: "2-digit", minute: "2-digit" };
  const tf = hass && hass.locale && hass.locale.time_format;
  if (tf === "12") o.hour12 = true;
  else if (tf === "24") o.hour12 = false;
  return o;
}

function ppcClock(hass, date) {
  return date.toLocaleTimeString(ppcLocale(hass), ppcTimeOptions(hass));
}

/* Remaining time and estimated end, from the "print finish" timestamp. */
function ppcEta(hass, finishId, lang, now) {
  const v = ppcStr(hass, finishId);
  if (!v) return null;
  const end = new Date(v);
  if (isNaN(end.getTime())) return null;
  const t = now === undefined ? Date.now() : now;
  const left = end.getTime() - t;
  const sameDay = end.toDateString() === new Date(t).toDateString();
  const day = sameDay ? "" : end.toLocaleDateString(ppcLocale(hass), { weekday: "short" }) + " ";
  return {
    ms: left,
    left: left > 30000 ? ppcDuration(lang, left) : ppcT(lang, "any_moment"),
    end: day + ppcClock(hass, end)
  };
}

/* Fan icon spin period in seconds: faster fans spin faster, within limits. */
function ppcSpin(rpm) {
  return Math.max(0.4, Math.min(3, 3000 / rpm)).toFixed(2);
}

/* ------------------------------------------------------------------ */
/* Discovery                                                           */
/* ------------------------------------------------------------------ */

/* The printer (device id): the configured one, the device of a configured
   status entity, or the first PrusaLink printer found. */
function ppcFindDevice(hass, config) {
  const ents = (hass && hass.entities) || {};
  if (config.device) return config.device;
  const st = config.status_entity && ents[config.status_entity];
  if (st && st.device_id) return st.device_id;
  const ids = Object.keys(ents).filter(function (id) {
    const e = ents[id];
    return e.platform === PPC_PLATFORM && e.translation_key === "printer_state" && id.indexOf("sensor.") === 0;
  }).sort();
  return ids.length ? ents[ids[0]].device_id || null : null;
}

/* Returns { device, entities } where entities maps every key of
   PPC_ENTITIES and PPC_EXTRA_ENTITIES to an entity id or null. */
function ppcResolve(hass, config) {
  const ents = (hass && hass.entities) || {};
  const device = ppcFindDevice(hass, config);
  const found = {};
  if (device) {
    Object.keys(ents).sort().forEach(function (id) {
      const e = ents[id];
      if (e.device_id !== device || e.platform !== PPC_PLATFORM || !e.translation_key) return;
      const k = id.split(".")[0] + ":" + e.translation_key;
      if (!found[k]) found[k] = id;
    });
  }
  const out = {};
  Object.keys(PPC_ENTITIES).forEach(function (key) {
    const d = PPC_ENTITIES[key];
    out[key] = config[key + "_entity"] || found[d[0] + ":" + d[1]] || null;
  });
  PPC_EXTRA_ENTITIES.forEach(function (key) { out[key] = config[key + "_entity"] || null; });
  return { device: device, entities: out };
}

function ppcDeviceInfo(hass, device) {
  const d = device && hass && hass.devices && hass.devices[device];
  if (!d) return { name: "", model: "" };
  return { name: d.name_by_user || d.name || "", model: d.model || d.manufacturer || "" };
}

/* ------------------------------------------------------------------ */
/* Material slots (MMU)                                                */
/* ------------------------------------------------------------------ */

/* The slot entities are chosen by hand: PrusaLink does not provide them. */

/* Raw state of an entity, or null when the entity does not exist. */
function ppcRaw(hass, id) {
  const s = id && hass && hass.states && hass.states[id];
  return s ? String(s.state) : null;
}

function ppcBlank(v) {
  return PPC_BLANK.indexOf(String(v).trim().toLowerCase()) >= 0;
}

/* The configured slots, as an array (anything else counts as no slots). */
function ppcMatList(config) {
  return config && Array.isArray(config.materials) ? config.materials : [];
}

/* State of one slot, by priority:
   error > feeding > active > loaded > empty > unavailable. */
function ppcSlotState(hass, slot, statusId, feederId) {
  if (ppcRaw(hass, slot.active_entity) === "on") {
    const printer = ppcRaw(hass, statusId);
    if (printer === "error" || printer === "attention") return "error";
    const feeder = feederId ? ppcRaw(hass, feederId) : null;
    if (feeder !== null && feeder !== "unavailable" && !ppcBlank(feeder)) return "feeding";
    return "active";
  }
  const mat = ppcRaw(hass, slot.material_entity);
  if (mat === null || mat === "unavailable") return "unavailable";
  return ppcBlank(mat) ? "empty" : "loaded";
}

/* The slots to show: items without material_entity are ignored; the default
   name is the position in the list (1, 2, 3...). */
function ppcSlots(hass, config, statusId) {
  const out = [];
  ppcMatList(config).forEach(function (m, i) {
    if (!m || typeof m !== "object" || !m.material_entity) return;
    const state = ppcSlotState(hass, m, statusId, config.feeder_entity);
    const mat = ppcRaw(hass, m.material_entity);
    const named = m.name !== undefined && m.name !== null && String(m.name).trim() !== "";
    out.push({
      name: named ? String(m.name) : String(i + 1),
      material_entity: m.material_entity,
      active_entity: m.active_entity || null,
      state: state,
      material: mat !== null && mat !== "unavailable" && !ppcBlank(mat) ? mat : null
    });
  });
  return out;
}

function ppcLoadedCount(slots) {
  return slots.filter(function (s) { return PPC_SLOT_LOADED.indexOf(s.state) >= 0; }).length;
}

/* The materials section is shown: then the PrusaLink material tile of the
   details is left out. Depends on the configuration only. */
function ppcMaterialsVisible(config) {
  return !!config && config.show_materials !== false && ppcMatList(config).some(function (m) {
    return !!m && typeof m === "object" && !!m.material_entity;
  });
}

/* Signature of everything the materials section depends on. */
function ppcMatSig(hass, config, statusId) {
  const raw = function (id) { const v = ppcRaw(hass, id); return v === null ? "\u0000" : v; }; // NUL: marks a missing entity in the signature
  return ppcMatList(config).map(function (m) {
    if (!m || typeof m !== "object") return "";
    return [m.name, m.material_entity, raw(m.material_entity), m.active_entity, raw(m.active_entity)].join("~");
  }).join("|") + "#" + raw(config.feeder_entity) + "#" + raw(statusId);
}

/* Editor helpers: each one returns a new array and never changes the one given. */
function ppcSlotAdd(list) {
  return list.concat([{}]);
}

function ppcSlotRemove(list, i) {
  return list.filter(function (x, j) { return j !== i; });
}

function ppcSlotMove(list, i, dir) {
  const out = list.slice();
  const j = i + dir;
  if (i < 0 || i >= list.length || j < 0 || j >= list.length) return out;
  out[i] = list[j];
  out[j] = list[i];
  return out;
}

/* For sensor.<base>_slot_<n>_material, the matching
   binary_sensor.<base>_slot_<n>_active if it exists. Only an aid of the editor. */
function ppcSuggestActive(hass, materialId) {
  const m = /^sensor\.(.+)_slot_(\d+)_material$/.exec(materialId || "");
  if (!m) return null;
  const id = "binary_sensor." + m[1] + "_slot_" + m[2] + "_active";
  return hass && hass.states && hass.states[id] ? id : null;
}

/* Applies the values of a slot row of the editor; when the material changes
   and no active entity is set, proposes the matching one. */
function ppcSlotEdit(hass, list, i, value) {
  const prev = list[i] || {};
  const item = {};
  PPC_SLOT_KEYS.concat(Object.keys(value || {})).forEach(function (k) {
    const v = value ? value[k] : undefined;
    if (v !== undefined && v !== null && String(v) !== "" && !(k in item)) item[k] = v;
  });
  if (item.material_entity && item.material_entity !== prev.material_entity && !item.active_entity) {
    const active = ppcSuggestActive(hass, item.material_entity);
    if (active) {
      const ordered = { material_entity: item.material_entity, active_entity: active };
      Object.keys(item).forEach(function (k) { if (!(k in ordered)) ordered[k] = item[k]; });
      return list.slice(0, i).concat([ordered], list.slice(i + 1));
    }
  }
  return list.slice(0, i).concat([item], list.slice(i + 1));
}

/* ------------------------------------------------------------------ */
/* Nozzle section                                                      */
/* ------------------------------------------------------------------ */

/* on = true, off = false, anything else (unknown, unavailable, missing) = null. */
function ppcFlag(hass, id) {
  const v = ppcRaw(hass, id);
  return v === "on" ? true : v === "off" ? false : null;
}

function ppcNozzleNumber(hass, id) {
  const v = ppcRaw(hass, id);
  if (v === null) return null;
  const n = parseFloat(v);
  return isFinite(n) ? n : null;
}

/* "0,4 mm": 1-2 decimals in the locale of Home Assistant, no trailing zeros. */
function ppcDiameterText(locale, value, unit) {
  if (value === null) return PPC_DASH;
  let s;
  try {
    s = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(value);
  } catch (e) {
    s = String(Math.round(value * 100) / 100);
  }
  return s + " " + (unit || "mm");
}

/* Index of the dot of the scale nearest to the diameter (ties: the larger), -1 without a value. */
function ppcNozzleDot(value) {
  if (value === null || value === undefined || !isFinite(value)) return -1;
  let best = 0;
  let bestD = Infinity;
  PPC_NOZ_SIZES.forEach(function (d, i) {
    const dist = Math.abs(value - d[0]);
    if (dist <= bestD + 1e-9) { best = i; bestD = dist; }
  });
  return best;
}

/* The section shows the diameter: the details tile of the diameter is then hidden. */
function ppcNozzleShowsDiameter(config) {
  return !!config && config.show_nozzle !== false && !!config.nozzle_diameter_entity;
}

/* View model of the nozzle section, or null when it is hidden. Only the
   entities written in the configuration are read: there is no discovery. */
function ppcNozzle(hass, config, lang, locale) {
  if (!config || config.show_nozzle === false) return null;
  const t = function (k, v) { return ppcT(lang, k, v); };
  const low = function (s) { return String(s).toLocaleLowerCase(locale); };
  const cols = [];
  const parts = [];
  const dId = config.nozzle_diameter_entity;
  if (dId) {
    const v = ppcNozzleNumber(hass, dId);
    const unit = ppcUnit(hass, dId, "mm");
    const dot = ppcNozzleDot(v);
    const exact = v !== null && Math.abs(v - PPC_NOZ_SIZES[dot][0]) < 1e-6;
    const text = ppcDiameterText(locale, v, unit);
    cols.push({
      key: "diameter", entity: dId, state: v === null ? "unknown" : "on", icon: "mdi:diameter-outline",
      label: t("diameter"), value: text, detail: "", aria: text, dot: dot,
      title: v === null || exact ? "" : ppcFormatNumber(locale, v, Math.max(1, ppcDecimals(v))) + " " + unit
    });
    parts.push(v === null ? t("diameter_unknown") : text);
  }
  [
    ["tip", "nozzle_hardened_entity", "mdi:diamond-stone", "mdi:diamond-stone",
      ["hardened", "abrasive_ok", "hardened"], ["standard", "no_abrasive", "tip_standard"], "tip_unknown"],
    ["flow", "nozzle_high_flow_entity", "mdi:speedometer", "mdi:speedometer-slow",
      ["high_flow", "high_rate", "high_flow"], ["standard", "normal_rate", "flow_standard"], "flow_unknown"]
  ].forEach(function (d) {
    const id = config[d[1]];
    if (!id) return;
    const f = ppcFlag(hass, id);
    const txt = f === true ? d[4] : d[5];
    const aria = t(f === null ? d[6] : txt[2]);
    cols.push({
      key: d[0], entity: id, state: f === true ? "on" : f === false ? "off" : "unknown",
      icon: f === true ? d[2] : d[3], label: t(d[0]),
      value: f === null ? PPC_DASH : t(txt[0]), detail: f === null ? "" : t(txt[1]), aria: aria, dot: -1, title: ""
    });
    parts.push(low(aria));
  });
  if (!cols.length) return null;
  return { cols: cols, summary: t("nozzle_summary", { items: parts.join(", ") }) };
}

function ppcNozSig(hass, config, locale) {
  if (!config || config.show_nozzle === false) return "";
  return PPC_NOZ_KEYS.slice(1).map(function (k) {
    const id = config[k];
    if (!id) return "";
    const s = hass && hass.states && hass.states[id];
    return id + "=" + (s ? s.state + "~" + ((s.attributes && s.attributes.unit_of_measurement) || "") : "\u0000"); // NUL: marks a missing entity in the signature
  }).join("|") + "#" + locale;
}

/* Editor aid: for one of the three entities of a tool, the other two with the
   same base name, when they exist. */
function ppcNozzleTwins(hass, key, id) {
  const d = PPC_NOZ_TWINS[key];
  const out = {};
  if (!d || !id) return out;
  const m = new RegExp("^" + d[0] + "\\.(.+_tool_\\d+)_" + d[1] + "$").exec(id);
  if (!m) return out;
  Object.keys(PPC_NOZ_TWINS).forEach(function (k) {
    if (k === key) return;
    const o = PPC_NOZ_TWINS[k];
    const cand = o[0] + "." + m[1] + "_" + o[1];
    if (hass && hass.states && hass.states[cand]) out[k] = cand;
  });
  return out;
}

/* Values of the nozzle panel: clean, and with the twins of a newly chosen
   entity proposed in the fields that are still empty. */
function ppcNozzleEdit(hass, prev, value) {
  const v = value || {};
  const old = prev || {};
  const out = { show_nozzle: v.show_nozzle !== false };
  PPC_NOZ_KEYS.slice(1).forEach(function (k) { if (v[k]) out[k] = v[k]; });
  Object.keys(PPC_NOZ_TWINS).forEach(function (k) {
    if (!out[k] || out[k] === old[k]) return;
    const tw = ppcNozzleTwins(hass, k, out[k]);
    Object.keys(tw).forEach(function (o) { if (!out[o]) out[o] = tw[o]; });
  });
  const ordered = {};
  PPC_NOZ_KEYS.forEach(function (k) { if (out[k] !== undefined) ordered[k] = out[k]; });
  return ordered;
}

/* ------------------------------------------------------------------ */
/* Job preview and sections                                            */
/* ------------------------------------------------------------------ */

/* CSS aspect ratio of the job preview from the size of the image, limited
   between 4 / 5 and 21 / 9; null without a size (the placeholder stays). */
function ppcPreviewRatio(w, h) {
  w = Math.round(Number(w));
  h = Math.round(Number(h));
  if (!(w > 0) || !(h > 0)) return null;
  if (w * PPC_PV_MIN[1] < h * PPC_PV_MIN[0]) return PPC_PV_MIN.join(" / ");
  if (w * PPC_PV_MAX[1] > h * PPC_PV_MAX[0]) return PPC_PV_MAX.join(" / ");
  const gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
  const g = gcd(w, h);
  return (w / g) + " / " + (h / g);
}

/* Heading shared by every section: icon, title and an optional note on the right. */
function ppcSecHead(icon, title, note) {
  return '<div class="sec-h"><ha-icon icon="' + icon + '"></ha-icon><span class="sec-t">' + ppcEsc(title) + "</span>" +
    (note ? '<span class="sec-x">' + ppcEsc(note) + "</span>" : "") + "</div>";
}

/* ------------------------------------------------------------------ */
/* Temperature chart                                                   */
/* ------------------------------------------------------------------ */

/* SVG path for a series of [time, value] points in a 100 x 40 box.
   Target series are drawn as steps. */
function ppcPath(points, t0, t1, lo, hi, step) {
  if (!points || !points.length) return "";
  const span = hi - lo || 1;
  const x = function (t) { return Math.max(0, Math.min(100, (t - t0) / (t1 - t0) * 100)).toFixed(1); };
  const y = function (v) { return (38 - (v - lo) / span * 36).toFixed(1); };
  let d = "";
  let last = null;
  points.forEach(function (p) {
    const px = x(p[0]);
    const py = y(p[1]);
    if (d === "") d = "M" + px + " " + py;
    else d += (step ? " L" + px + " " + last : "") + " L" + px + " " + py;
    last = py;
  });
  return d + " L100 " + last;
}

function ppcChartSvg(actual, target, t0, t1, color) {
  const all = (actual || []).concat(target || []);
  if (!all.length) return "";
  let lo = Infinity;
  let hi = -Infinity;
  all.forEach(function (p) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; });
  if (hi - lo < 5) { hi += 3; lo = Math.max(0, lo - 2); }
  return '<path d="' + ppcPath(target, t0, t1, lo, hi, true) + '" fill="none" stroke="var(--secondary-text-color)"' +
    ' stroke-width="1.3" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>' +
    '<path d="' + ppcPath(actual, t0, t1, lo, hi, false) + '" fill="none" stroke="' + color + '"' +
    ' stroke-width="2" vector-effect="non-scaling-stroke"/>';
}

/* Converts the REST history response (minimal_response) to
   { entity_id: [[time_ms, value], ...] }. */
function ppcParseHistory(res) {
  const out = {};
  (res || []).forEach(function (list) {
    if (!list || !list.length || !list[0].entity_id) return;
    out[list[0].entity_id] = list.map(function (s) {
      const t = s.last_updated || s.last_changed || (s.lu ? s.lu * 1000 : null);
      return [typeof t === "number" ? t : Date.parse(t), parseFloat(s.state !== undefined ? s.state : s.s)];
    }).filter(function (p) { return p[0] && !isNaN(p[1]); });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const PPC_CSS = `
:host { display: block; }
ha-card { overflow: hidden; padding: 0; height: 100%; }
[data-more] { cursor: pointer; }
[data-more]:focus-visible, button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
.hero { position: relative; width: 100%; background: #000; }
.media { display: flex; flex-direction: column; width: 100%; }
.mbox { position: relative; width: 100%; min-width: 0; overflow: hidden; }
.mcam { aspect-ratio: 16 / 10; }
.mcam img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mpv { aspect-ratio: 2 / 1; background: #101010; border-top: 1px solid rgba(255, 255, 255, .16); }
.mpv.full { aspect-ratio: 16 / 10; border-top: none; }
.mpv img { width: 100%; height: 100%; object-fit: contain; display: block; }
.pvtag { position: absolute; top: 8px; right: 8px; padding: 2px 9px; border-radius: 10px; font-size: 10px;
  font-weight: 600; letter-spacing: .3px; color: #fff; background: rgba(20, 20, 20, .62); pointer-events: none; }
.nocam { display: flex; width: 100%; height: 110px; flex-direction: column; align-items: center; justify-content: center;
  gap: 6px; color: var(--secondary-text-color); font-size: 12px; background: var(--secondary-background-color); }
.nocam ha-icon { --mdc-icon-size: 34px; opacity: .6; }
.pill { position: absolute; top: 12px; left: 12px; display: flex; align-items: center; gap: 6px;
  padding: 4px 12px 4px 8px; border-radius: 16px; font-size: 12px; font-weight: 600; letter-spacing: .3px; color: #fff;
  background: rgba(20, 20, 20, .62); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); pointer-events: none; }
.pill .dot { width: 8px; height: 8px; border-radius: 50%; }
.scrim { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: flex-end; gap: 12px;
  padding: 26px 14px 10px; background: linear-gradient(transparent, rgba(0, 0, 0, .72)); color: #fff; pointer-events: none; }
.scrim .file { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.bar { height: 4px; background: var(--divider-color); }
.bar > div { height: 100%; width: 0%; background: var(--ppc-accent, var(--primary-color)); transition: width .6s ease;
  border-radius: 0 2px 2px 0; }
.head { display: flex; align-items: center; gap: 12px; padding: 12px 16px 4px; }
.head .badge { width: 40px; height: 40px; border-radius: 50%; flex: none; display: flex; align-items: center;
  justify-content: center; color: #fff; }
.head .badge ha-icon { --mdc-icon-size: 22px; }
.head .tt { flex: 1; min-width: 0; }
.head .t { font-size: 16px; font-weight: 600; color: var(--primary-text-color); line-height: 1.3; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.head .s { font-size: 13px; color: var(--secondary-text-color); line-height: 1.3; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.head .big { font-size: 24px; font-weight: 700; color: var(--ppc-accent, var(--primary-text-color)); }
/* Sections: same box and heading; a divider only between two visible sections. */
.sec { container-type: inline-size; padding: 10px 12px 12px; }
.sec:not(.hide) ~ .sec:not(.hide) { padding-top: 0; }
.sec:not(.hide) ~ .sec:not(.hide)::before { content: ""; display: block; height: 1px; margin-bottom: 10px;
  background: var(--divider-color); }
.sec-h { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; min-width: 0; }
.sec-h ha-icon { --mdc-icon-size: 20px; display: block; width: 20px; height: 20px; line-height: 0; flex: none;
  color: var(--secondary-text-color); }
.sec-t { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; color: var(--primary-text-color); overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.sec-x { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; }
.charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
.ch, .cell { border-radius: 12px; min-width: 0;
  background: var(--ha-card-background-secondary, rgba(var(--rgb-primary-text-color, 0, 0, 0), .045)); }
.ch { padding: 8px 10px 6px; }
.ch .hd { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; margin-bottom: 4px; }
.ch .lbl { font-size: 11px; color: var(--secondary-text-color); }
.ch .val { font-size: 14px; font-weight: 600; color: var(--primary-text-color); white-space: nowrap; }
.ch .val small, .cell .v small { font-weight: 500; color: var(--secondary-text-color); }
.ch svg { width: 100%; height: 46px; display: block; }
.ch .leg { display: flex; gap: 10px; font-size: 10px; color: var(--secondary-text-color); margin-top: 3px; }
.leg i { display: inline-block; width: 10px; height: 0; border-top: 2px solid; margin-right: 3px; vertical-align: middle; }
.leg i.d { border-top-style: dashed; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; }
.cell { display: flex; align-items: center; gap: 7px; padding: 8px; }
.cell .ic { width: 30px; height: 30px; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; }
/* ha-icon is inline: without display:block and line-height:0 the baseline gap
   moves the rotation origin below the glyph and the fan wobbles. */
.cell .ic ha-icon { --mdc-icon-size: 18px; display: block; width: 18px; height: 18px; line-height: 0; }
.cell .tx { min-width: 0; }
.cell .v { font-size: 14px; font-weight: 600; color: var(--primary-text-color); white-space: nowrap; overflow: hidden;
  text-overflow: ellipsis; }
.cell .k { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@keyframes ppcspin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.cell .ic.spin ha-icon { animation: ppcspin 1s linear infinite; transform-origin: 50% 50%; will-change: transform; }
.mgrid { display: grid; grid-template-columns: repeat(var(--cols, 5), minmax(0, 1fr)); gap: 8px; }
@container (max-width: 359px) { .mgrid { grid-template-columns: repeat(var(--cols-s, 3), minmax(0, 1fr)); } }
/* Same look as the detail tiles: secondary background, no border. */
.slot { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 4px; border-radius: 12px;
  min-width: 0; box-sizing: border-box;
  background: var(--ha-card-background-secondary, rgba(var(--rgb-primary-text-color, 0, 0, 0), .045)); }
.slot .sl { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: var(--secondary-text-color);
  max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.slot .ring { width: 44px; height: 44px; border-radius: 50%; flex: none; display: flex; align-items: center;
  justify-content: center; color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); }
.slot .ring ha-icon { --mdc-icon-size: 30px; display: block; width: 30px; height: 30px; line-height: 0; }
.slot .mn { font-size: 14px; font-weight: 500; color: var(--primary-text-color); max-width: 100%; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.slot .mn.none { color: var(--secondary-text-color); }
.slot .st { font-size: 11px; line-height: 1.25; color: var(--c); max-width: 100%; text-align: center; overflow-wrap: anywhere; }
.slot.s-active, .slot.s-feeding, .slot.s-error { background: color-mix(in srgb, var(--c) 16%, transparent); }
.slot.s-empty .ring { background: transparent; box-sizing: border-box;
  border: 1.5px dashed color-mix(in srgb, var(--c) 50%, transparent); }
.slot.s-unavailable { opacity: .4; }
@keyframes ppcpulse {
  0% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 30%, transparent), 0 0 0 0 color-mix(in srgb, var(--c) 45%, transparent); }
  70%, 100% { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 30%, transparent), 0 0 0 10px color-mix(in srgb, var(--c) 0%, transparent); }
}
.slot.s-active .ring { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 30%, transparent); animation: ppcpulse 2s ease-out infinite; }
@media (prefers-reduced-motion: reduce) { .cell .ic.spin ha-icon, .slot.s-active .ring { animation: none; } }
.ntile { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 8px; }
/* Compact like the detail tiles, with the same background and no border: icon and label on one line,
   then value and detail. */
.ncol { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: "i l" "v v" "d d";
  column-gap: 6px; align-items: center; padding: 8px 10px; min-width: 0; border-radius: 12px;
  background: var(--ha-card-background-secondary, rgba(var(--rgb-primary-text-color, 0, 0, 0), .045)); }
.ncol .ni { grid-area: i; --mdc-icon-size: 18px; display: block; width: 18px; height: 18px; line-height: 0; margin: -1px 0;
  color: var(--c); }
.ncol .nl { grid-area: l; }
.ncol .nv { grid-area: v; margin-top: 1px; }
.ncol .nd, .ncol .nscale { grid-area: d; }
.ncol .nl, .ncol .nd { font-size: 11px; line-height: 1.2; color: var(--secondary-text-color); overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.ncol .nd { min-height: 11px; line-height: 1; }
.ncol .nv { font-size: 14px; font-weight: 600; line-height: 1.25; color: var(--primary-text-color); overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap; }
.ncol.n-off .nv, .ncol.n-unknown .nv { color: var(--secondary-text-color); }
.ncol.n-unknown .ni, .ncol.n-unknown .nv, .ncol.n-unknown .nd { opacity: .5; }
.nscale { display: flex; align-items: flex-end; gap: 4px; height: 10px; margin-top: 1px; }
.nscale i { display: block; flex: none; border-radius: 50%; background: var(--divider-color); }
.nscale i.on { background: var(--info-color, #03a9f4); }
@container (max-width: 339px) {
  .ntile { grid-template-columns: minmax(0, 1fr); }
  .ncol .nd-none { display: none; }
}
.acts { display: flex; gap: 8px; padding: 0 12px 14px; }
.acts button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 9px 8px;
  border: none; border-radius: 12px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; transition: filter .15s;
  background: color-mix(in srgb, var(--primary-color) 14%, transparent); color: var(--primary-color); }
.acts button:hover { filter: brightness(1.08); }
.acts button ha-icon { --mdc-icon-size: 17px; }
.acts button.cancel { background: color-mix(in srgb, var(--red-color, #f44336) 14%, transparent); color: var(--red-color, #f44336); }
.acts button.cancel.confirm { background: var(--red-color, #f44336); color: #fff; }
.acts button[disabled] { opacity: .4; cursor: not-allowed; }
.empty { display: flex; align-items: center; gap: 14px; padding: 16px; }
.empty ha-icon { --mdc-icon-size: 32px; color: var(--secondary-text-color); flex: none; }
.empty .t { font-size: 15px; font-weight: 600; color: var(--primary-text-color); }
.empty .s { font-size: 13px; color: var(--secondary-text-color); margin-top: 2px; }
.hide { display: none !important; }
`;

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

class PrusaLinkPrinterCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tick = 0;
    this._confirm = false;
    this._hist = {};
  }

  static getConfigElement() { return document.createElement(PPC_EDITOR_TAG); }

  static getStubConfig() { return {}; }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    this._config = Object.assign({}, PPC_DEFAULTS, config);
    this._built = false;
    this._histKey = "";
    if (this._hass) this.hass = this._hass;
  }

  getCardSize() {
    const c = this._config;
    if (!c) return 7;
    return 7 + (c.show_materials && ppcMatList(c).length ? 2 : 0) + (ppcNozzle(null, c, "en", "en") ? 2 : 0);
  }

  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    const r = ppcResolve(hass, this._config);
    this._dev = r.device;
    this._e = r.entities;
    this._lang = ppcLang(hass);
    if (!this._e.status) { this._renderEmpty(); return; }
    if (!this._built || this._builtLang !== this._lang) this._build();
    this._update();
    const key = [this._e.nozzle, this._e.nozzle_target, this._e.bed, this._e.bed_target, this._config.hours_to_show].join();
    if (this._config.show_charts && key !== this._histKey) { this._histKey = key; this._fetchHistory(); }
  }

  connectedCallback() { this._startTimers(); }

  disconnectedCallback() { this._stopTimers(); }

  _startTimers() {
    this._stopTimers();
    this._timer = setInterval(() => { this._syncMedia(true); this._updateEta(); }, PPC_MEDIA_REFRESH);
    this._hTimer = setInterval(() => this._fetchHistory(), PPC_HISTORY_REFRESH);
  }

  _stopTimers() {
    if (this._timer) clearInterval(this._timer);
    if (this._hTimer) clearInterval(this._hTimer);
    this._timer = null;
    this._hTimer = null;
  }

  _t(key, vars) { return ppcT(this._lang, key, vars); }

  _renderEmpty() {
    this._built = false;
    this.shadowRoot.innerHTML = "<style>" + PPC_CSS + "</style><ha-card><div class=\"empty\">" +
      "<ha-icon icon=\"mdi:printer-3d-off\"></ha-icon><div><div class=\"t\">" + ppcEsc(this._t("not_found")) +
      "</div><div class=\"s\">" + ppcEsc(this._t("not_found_hint")) + "</div></div></div></ha-card>";
  }

  async _fetchHistory() {
    const hass = this._hass;
    const e = this._e;
    if (!hass || !e || !this._config.show_charts || typeof hass.callApi !== "function") return;
    const ids = [e.nozzle, e.nozzle_target, e.bed, e.bed_target].filter(Boolean);
    if (!ids.length) return;
    const span = Math.max(1, Number(this._config.hours_to_show) || 3) * 3600000;
    const start = new Date(Date.now() - span).toISOString();
    try {
      const res = await hass.callApi("GET", "history/period/" + start + "?filter_entity_id=" + ids.join(",") +
        "&minimal_response&no_attributes");
      this._hist = ppcParseHistory(res);
      this._drawCharts();
    } catch (err) {
      /* history is optional: keep the card usable without it */
    }
  }

  _drawCharts() {
    if (!this._built) return;
    const now = Date.now();
    const t0 = now - Math.max(1, Number(this._config.hours_to_show) || 3) * 3600000;
    const h = this._hist || {};
    const e = this._e;
    const root = this.shadowRoot;
    root.querySelector("#chn svg").innerHTML = ppcChartSvg(h[e.nozzle], h[e.nozzle_target], t0, now, "var(--red-color, #f44336)");
    root.querySelector("#chb svg").innerHTML = ppcChartSvg(h[e.bed], h[e.bed_target], t0, now, "var(--orange-color, #ff9800)");
  }

  _build() {
    const t = (k) => ppcEsc(this._t(k));
    const c = this._config;
    const chart = (id, label, color) =>
      `<div class="ch" id="${id}" data-more="" tabindex="0" role="button">
        <div class="hd"><span class="lbl">${t(label)}</span><span class="val" id="${id}v"></span></div>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"></svg>
        <div class="leg"><span><i style="border-color:${color}"></i>${t("current")}</span>` +
      `<span><i class="d" style="border-color:var(--secondary-text-color)"></i>${t("target")}</span></div>
      </div>`;
    this.shadowRoot.innerHTML = `<style>${PPC_CSS}</style>
<ha-card>
  <div class="hero${c.show_media ? "" : " hide"}" id="hero" data-more="" tabindex="0" role="button">
    <div class="media" id="media">
      <div class="mbox mcam hide" id="mcam"><img id="cam" alt=""></div>
      <div class="mbox mpv hide" id="mpv" data-more="" tabindex="0" role="button"><img id="pv" alt="">
        <span class="pvtag">${t("preview")}</span></div>
    </div>
    <div class="nocam hide" id="nocam"><ha-icon icon="mdi:camera-off-outline"></ha-icon><span>${t("no_image")}</span></div>
    <div class="pill" id="pill"><span class="dot" id="dot"></span><span id="pilltx"></span></div>
    <div class="scrim hide" id="scrim"><span class="file" id="file"></span></div>
  </div>
  <div class="bar"><div id="barfill"></div></div>
  <div class="head" id="head" data-more="" tabindex="0" role="button">
    <div class="badge" id="badge"><ha-icon id="badgei"></ha-icon></div>
    <div class="tt"><div class="t" id="name"></div><div class="s" id="sub"></div></div>
    <div class="big hide" id="big"></div>
  </div>
  <div class="sec mats hide" id="mats"></div>
  <div class="sec temps${c.show_charts ? "" : " hide"}" id="temps">
    ${ppcSecHead("mdi:thermometer", this._t("temperatures"))}
    <div class="charts">
      ${chart("chn", "nozzle", "var(--red-color, #f44336)")}
      ${chart("chb", "bed", "var(--orange-color, #ff9800)")}
    </div>
  </div>
  <div class="sec noz hide" id="noz"></div>
  <div class="sec dets${c.show_details ? "" : " hide"}" id="dets">
    ${ppcSecHead("mdi:information-outline", this._t("details"))}
    <div class="grid" id="grid"></div>
  </div>
  <div class="acts hide" id="acts"></div>
</ha-card>`;
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => this._onActivate(ev));
    root.addEventListener("keydown", (ev) => {
      if ((ev.key === "Enter" || ev.key === " ") && ev.target && ev.target.hasAttribute && ev.target.hasAttribute("data-more")) {
        ev.preventDefault();
        this._onActivate(ev);
      }
    });
    const cam = root.getElementById("cam");
    const pv = root.getElementById("pv");
    cam.onerror = () => { this._camErr = true; this._showMedia(); };
    cam.onload = () => { this._camErr = false; this._showMedia(); };
    pv.onerror = () => { this._pvErr = true; this._setPvRatio(null); this._showMedia(); };
    pv.onload = () => {
      this._pvErr = false;
      this._setPvRatio(ppcPreviewRatio(pv.naturalWidth, pv.naturalHeight));
      this._showMedia();
    };
    this._built = true;
    this._builtLang = this._lang;
    this._gridSig = "";
    this._matSig = "";
    this._nozSig = "";
    this._actSig = "";
    this._pvSrc = "";
    this._pvRatio = null;
    this._drawCharts();
  }

  /* Clicks are delegated from the shadow root, so the elements can be
     replaced on update without losing a click between mousedown and mouseup. */
  _onActivate(ev) {
    const path = ev.composedPath ? ev.composedPath() : [ev.target];
    for (const el of path) {
      if (!el || !el.getAttribute) continue;
      if (el.tagName === "BUTTON" && el.dataset.action) { ev.stopPropagation(); this._onAction(el); return; }
      if (el.hasAttribute("data-more")) {
        const id = el.getAttribute("data-more") || this._moreFor(el.id);
        if (id) this._more(id);
        return;
      }
    }
  }

  _moreFor(id) {
    const e = this._e;
    return {
      hero: e.camera || e.preview,
      mpv: e.preview,
      head: e.status,
      chn: e.nozzle,
      chb: e.bed
    }[id] || null;
  }

  _more(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: entityId } }));
  }

  _onAction(btn) {
    const action = btn.dataset.action;
    const id = btn.dataset.entity;
    if (action !== "cancel") { this._press(id); return; }
    if (this._confirm) {
      this._confirm = false;
      clearTimeout(this._confirmTimer);
      this._press(id);
    } else {
      this._confirm = true;
      clearTimeout(this._confirmTimer);
      this._confirmTimer = setTimeout(() => { this._confirm = false; this._update(); }, 4000);
    }
    this._update();
  }

  _press(id) {
    if (id && this._hass) this._hass.callService("button", "press", { entity_id: id });
  }

  _picture(id) {
    const s = id && this._hass.states[id];
    if (!s || s.state === "unavailable" || s.state === "unknown" || !s.attributes.entity_picture) return null;
    return s.attributes.entity_picture;
  }

  _syncMedia(refresh) {
    if (!this._hass || !this._built || !this._config.show_media) return;
    const root = this.shadowRoot;
    const st = ppcStr(this._hass, this._e.status);
    const camPic = this._picture(this._e.camera);
    const pvPic = PPC_JOB_STATES.indexOf(st) >= 0 ? this._picture(this._e.preview) : null;
    this._camOk = !!camPic;
    this._pvOk = !!pvPic;
    if (camPic && (refresh || !this._tick)) {
      this._tick += 1;
      root.getElementById("cam").src = camPic + (camPic.indexOf("?") >= 0 ? "&" : "?") + "ppc=" + this._tick;
    }
    if (pvPic && pvPic !== this._pvSrc) {
      this._pvSrc = pvPic;
      root.getElementById("pv").src = pvPic;
    }
    this._showMedia();
  }

  /* The preview takes the proportions of its image; set only when they change,
     because the same URL is loaded again at every state update. */
  _setPvRatio(ratio) {
    if (ratio === this._pvRatio) return;
    this._pvRatio = ratio;
    this.shadowRoot.getElementById("mpv").style.aspectRatio = ratio || "";
  }

  _showMedia() {
    if (!this._built) return;
    const root = this.shadowRoot;
    const cam = this._camOk && !this._camErr;
    const pv = this._pvOk && !this._pvErr;
    root.getElementById("mcam").classList.toggle("hide", !cam);
    const mpv = root.getElementById("mpv");
    mpv.classList.toggle("hide", !pv);
    mpv.classList.toggle("full", !cam);
    root.getElementById("media").classList.toggle("hide", !cam && !pv);
    root.getElementById("nocam").classList.toggle("hide", cam || pv);
  }

  _updateEta() {
    if (!this._built) return;
    const eta = ppcEta(this._hass, this._e.finish, this._lang);
    if (!eta) return;
    const rem = this.shadowRoot.querySelector('[data-key="remaining"] .v');
    if (rem) rem.textContent = eta.left;
    const end = this.shadowRoot.querySelector('[data-key="finish"] .v');
    if (end) end.textContent = eta.end;
  }

  _temp(value, target) {
    if (value === null) return PPC_DASH;
    let s = Math.round(value) + PPC_DEG;
    if (target !== null && target > 0) s += " <small>" + PPC_ARROW + " " + Math.round(target) + PPC_DEG + "</small>";
    return s;
  }

  _cells() {
    const hass = this._hass;
    const e = this._e;
    const loc = ppcLocale(hass);
    const grey = "var(--grey-color, #9e9e9e)";
    const cells = [];
    const add = (key, icon, color, value, label, entity, spin) =>
      cells.push({ key: key, icon: icon, color: color, value: value, label: label, entity: entity, spin: spin || "" });
    const eta = PPC_JOB_STATES.indexOf(ppcStr(hass, e.status)) >= 0 ? ppcEta(hass, e.finish, this._lang) : null;
    if (eta) {
      add("remaining", "mdi:timer-sand", "var(--blue-color, #2196f3)", ppcEsc(eta.left), this._t("remaining"), e.finish);
      add("finish", "mdi:flag-checkered", "var(--green-color, #4caf50)", ppcEsc(eta.end), this._t("finish"), e.finish);
    }
    const material = ppcStr(hass, e.material);
    if (material && material !== "---" && !ppcMaterialsVisible(this._config)) {
      add("material", "mdi:cube-outline", "var(--purple-color, #9c27b0)", ppcEsc(material), this._t("material"), e.material);
    }
    const speed = ppcNum(hass, e.speed);
    if (speed !== null) {
      add("speed", "mdi:speedometer", "var(--indigo-color, #3f51b5)", Math.round(speed) + "%", this._t("speed"), e.speed);
    }
    [["fan_print", "var(--cyan-color, #00bcd4)"], ["fan_hotend", "var(--teal-color, #009688)"]].forEach((f) => {
      const rpm = ppcNum(hass, e[f[0]]);
      if (rpm === null) return;
      const on = rpm > 0;
      add(f[0], "mdi:fan", on ? f[1] : grey,
        on ? ppcFormatNumber(loc, Math.round(rpm), 0) + " <small>" + ppcEsc(ppcUnit(hass, e[f[0]], "rpm")) + "</small>" : ppcEsc(this._t("fan_off")),
        this._t(f[0]), e[f[0]], on ? ppcSpin(rpm) : "");
    });
    const dia = ppcNum(hass, e.nozzle_diameter);
    if (dia !== null && !ppcNozzleShowsDiameter(this._config)) {
      add("nozzle_diameter", "mdi:diameter-variant", "var(--blue-grey-color, #607d8b)",
        ppcFormatNumber(loc, dia, Math.max(1, ppcDecimals(dia))) + " <small>" + ppcEsc(ppcUnit(hass, e.nozzle_diameter, "mm")) + "</small>",
        this._t("nozzle_diameter"), e.nozzle_diameter);
    }
    const energy = ppcNum(hass, e.energy);
    if (energy !== null) {
      add("energy", "mdi:lightning-bolt-outline", "var(--amber-color, #ffc107)",
        ppcFormatNumber(loc, energy, 2) + " <small>" + ppcEsc(ppcUnit(hass, e.energy, "kWh")) + "</small>",
        this._t("energy"), e.energy);
    }
    return cells;
  }

  /* Material slots: rebuilt only when one of their entities changes. */
  _updateMaterials() {
    const hass = this._hass;
    const c = this._config;
    const mats = this.shadowRoot.getElementById("mats");
    const visible = ppcMaterialsVisible(c);
    const sig = visible ? ppcMatSig(hass, c, this._e.status) : "";
    if (sig === this._matSig) return;
    this._matSig = sig;
    const slots = visible ? ppcSlots(hass, c, this._e.status) : [];
    mats.classList.toggle("hide", !slots.length);
    if (!slots.length) { mats.innerHTML = ""; return; }
    const t = (k, v) => ppcEsc(this._t(k, v));
    const total = slots.length;
    mats.innerHTML = ppcSecHead("mdi:movie-roll", this._t("materials"), this._t("loaded_count", { n: ppcLoadedCount(slots), t: total })) +
      `<div class="mgrid" style="--cols:${Math.min(total, 5)};--cols-s:${Math.min(total, 3)}">` +
      slots.map((s) => {
        const look = PPC_SLOT_STATES[s.state];
        const title = this._t("slot", { name: s.name });
        const label = this._t(look[1]);
        const mat = s.material === null ? `<div class="mn none">${PPC_DASH}</div>` :
          `<div class="mn" title="${ppcEsc(s.material)}">${ppcEsc(s.material)}</div>`;
        return `<div class="slot s-${s.state}" style="--c:${look[0]}" data-state="${s.state}"` +
          ` data-more="${ppcEsc(s.material_entity)}" tabindex="0" role="button">` +
          `<div class="sl">${ppcEsc(title)}</div>` +
          `<div class="ring"><ha-icon icon="mdi:movie-roll" role="img" aria-label="${ppcEsc(title + ": " + label)}"></ha-icon></div>` +
          `${mat}<div class="st">${ppcEsc(label)}</div></div>`;
      }).join("") + "</div>";
  }

  /* Nozzle: one tile, rebuilt only when one of its entities or the locale changes. */
  _updateNozzle() {
    const noz = this.shadowRoot.getElementById("noz");
    const locale = ppcLocale(this._hass);
    const sig = ppcNozSig(this._hass, this._config, locale);
    if (sig === this._nozSig) return;
    this._nozSig = sig;
    const m = sig ? ppcNozzle(this._hass, this._config, this._lang, locale) : null;
    noz.classList.toggle("hide", !m);
    if (!m) { noz.innerHTML = ""; return; }
    const color = { on: "var(--info-color, #03a9f4)", off: "var(--disabled-color, #6f6f6f)", unknown: "var(--disabled-color, #6f6f6f)" };
    const cols = m.cols.map((x) => {
      const c = x.key === "diameter" ? color.on : color[x.state];
      const bottom = x.key === "diameter" ?
        `<div class="nscale" aria-hidden="true"${x.title ? ` title="${ppcEsc(x.title)}"` : ""}>` +
        PPC_NOZ_SIZES.map((d, i) => `<i${i === x.dot ? ' class="on"' : ""} style="width:${d[1]}px;height:${d[1]}px"></i>`).join("") +
        "</div>" :
        (x.detail ? `<div class="nd">${ppcEsc(x.detail)}</div>` : '<div class="nd nd-none">&nbsp;</div>');
      return `<div class="ncol n-${x.state}" data-col="${x.key}" style="--c:${c}" data-more="${ppcEsc(x.entity)}" tabindex="0" role="button">` +
        `<ha-icon class="ni" icon="${x.icon}" role="img" aria-label="${ppcEsc(x.aria)}"></ha-icon>` +
        `<div class="nl">${ppcEsc(x.label)}</div><div class="nv">${ppcEsc(x.value)}</div>${bottom}</div>`;
    }).join("");
    noz.innerHTML = ppcSecHead("mdi:printer-3d-nozzle", this._t("nozzle")) +
      `<div class="ntile" role="group" aria-label="${ppcEsc(m.summary)}" style="--n:${m.cols.length}">${cols}</div>`;
  }

  _update() {
    if (!this._hass || !this._built) return;
    const hass = this._hass;
    const e = this._e;
    const c = this._config;
    const root = this.shadowRoot;
    const raw = hass.states[e.status] ? hass.states[e.status].state : "unavailable";
    const look = PPC_STATES[raw] || ["var(--grey-color, #9e9e9e)", "mdi:printer-3d"];
    const label = PPC_STATES[raw] ? this._t("state_" + raw) : raw;
    const printing = raw === "printing";
    const paused = raw === "paused";
    const attention = raw === "attention";

    this.style.setProperty("--ppc-accent", look[0]);
    root.getElementById("dot").style.background = look[0];
    root.getElementById("pilltx").textContent = label;
    this._syncMedia(false);

    const progress = ppcNum(hass, e.progress);
    const file = ppcStr(hass, e.file);
    const big = root.getElementById("big");
    root.getElementById("barfill").style.width = (progress !== null ? Math.max(0, Math.min(100, progress)) : 0) + "%";
    const showPct = progress !== null && (printing || paused || attention);
    big.textContent = showPct ? Math.round(progress) + "%" : "";
    big.classList.toggle("hide", !showPct);
    root.getElementById("file").textContent = file || "";
    root.getElementById("scrim").classList.toggle("hide", !file);

    const info = ppcDeviceInfo(hass, this._dev);
    root.getElementById("badge").style.background = look[0];
    root.getElementById("badgei").setAttribute("icon", look[1]);
    root.getElementById("name").textContent = c.name || info.name || "PrusaLink";
    const subtitle = c.subtitle !== undefined && c.subtitle !== null ? String(c.subtitle) : info.model;
    const start = ppcStr(hass, e.start);
    let status = label;
    if (printing && start) {
      const d = new Date(start);
      if (!isNaN(d.getTime())) status = this._t("started_at", { time: ppcClock(hass, d) });
    }
    root.getElementById("sub").textContent = subtitle ? subtitle + " " + PPC_DOT + " " + status : status;

    root.getElementById("chnv").innerHTML = this._temp(ppcNum(hass, e.nozzle), ppcNum(hass, e.nozzle_target));
    root.getElementById("chbv").innerHTML = this._temp(ppcNum(hass, e.bed), ppcNum(hass, e.bed_target));
    root.getElementById("chn").setAttribute("data-more", e.nozzle || "");
    root.getElementById("chb").setAttribute("data-more", e.bed || "");
    root.getElementById("head").setAttribute("data-more", e.status || "");
    root.getElementById("hero").setAttribute("data-more", e.camera || e.preview || "");
    root.getElementById("mpv").setAttribute("data-more", e.preview || "");

    /* rebuilt only when the content changes */
    const cells = c.show_details ? this._cells() : [];
    const grid = root.getElementById("grid");
    const gsig = (ppcMaterialsVisible(c) ? "m#" : "#") + cells.map((x) => [x.key, x.color, x.value, x.spin].join("~")).join("|");
    if (gsig !== this._gridSig) {
      this._gridSig = gsig;
      grid.innerHTML = cells.map((x) =>
        `<div class="cell" data-key="${x.key}" data-more="${ppcEsc(x.entity || "")}" tabindex="0" role="button">
          <div class="ic${x.spin ? " spin" : ""}" style="background:color-mix(in srgb, ${x.color} 18%, transparent);color:${x.color}">` +
        `<ha-icon icon="${x.icon}"${x.spin ? ` style="animation-duration:${x.spin}s"` : ""}></ha-icon></div>
          <div class="tx"><div class="v">${x.value}</div><div class="k">${ppcEsc(x.label)}</div></div>
        </div>`).join("");
    }
    root.getElementById("dets").classList.toggle("hide", !c.show_details || !cells.length);
    this._updateMaterials();
    this._updateNozzle();

    const acts = root.getElementById("acts");
    const list = [];
    if (c.show_actions) {
      if (printing) list.push(["pause", e.pause, "mdi:pause"]);
      if (paused) list.push(["resume", e.resume, "mdi:play"]);
      if (attention) list.push(["continue", e.continue, "mdi:play"]);
      if (printing || paused || attention) list.push(["cancel", e.cancel, "mdi:stop"]);
    }
    if (!list.length) {
      acts.classList.add("hide");
      this._confirm = false;
      this._actSig = "";
      return;
    }
    acts.classList.remove("hide");
    const asig = list.map((a) => a[0] + (ppcButtonOk(hass, a[1]) ? "1" : "0")).join("|") + (this._confirm ? "#c" : "");
    if (asig === this._actSig) return;
    this._actSig = asig;
    acts.innerHTML = list.map((a) => {
      const cancel = a[0] === "cancel";
      const text = cancel && this._confirm ? this._t("confirm") : this._t(a[0]);
      const cls = cancel ? "cancel" + (this._confirm ? " confirm" : "") : "";
      return `<button type="button" class="${cls}" data-action="${a[0]}" data-entity="${ppcEsc(a[1] || "")}"` +
        `${ppcButtonOk(hass, a[1]) ? "" : " disabled"}><ha-icon icon="${a[2]}"></ha-icon>${ppcEsc(text)}</button>`;
    }).join("");
  }
}

/* ------------------------------------------------------------------ */
/* Visual editor                                                       */
/* ------------------------------------------------------------------ */

/* ha-form is lazy-loaded by Home Assistant: loading the editor of a core card
   makes sure it is defined before the first render. */
async function ppcEnsureHaForm() {
  if (customElements.get("ha-form")) return;
  try {
    const helpers = await window.loadCardHelpers();
    const card = await helpers.createCardElement({ type: "entities", entities: [] });
    if (card && card.constructor && card.constructor.getConfigElement) await card.constructor.getConfigElement();
    await customElements.whenDefined("ha-form");
  } catch (e) {
    /* the editor stays empty; YAML mode keeps working */
  }
}

function ppcEditorSchema() {
  const entity = (key) => {
    const domain = PPC_ENTITIES[key][0];
    return { name: key + "_entity", selector: { entity: { filter: { domain: domain } } } };
  };
  return [
    { name: "device", selector: { device: { filter: { integration: PPC_PLATFORM } } } },
    {
      type: "grid", name: "", schema: [
        { name: "name", selector: { text: {} } },
        { name: "subtitle", selector: { text: {} } }
      ]
    },
    { name: "camera_entity", selector: { entity: { filter: { domain: "camera" } } } },
    { name: "energy_entity", selector: { entity: { filter: { domain: "sensor", device_class: "energy" } } } },
    {
      type: "expandable", name: "", title: "display", icon: "mdi:eye-outline", schema: [
        { name: "show_media", selector: { boolean: {} } },
        { name: "show_charts", selector: { boolean: {} } },
        { name: "hours_to_show", selector: { number: { min: 1, max: 24, step: 1, mode: "box" } } },
        { name: "show_details", selector: { boolean: {} } },
        { name: "show_actions", selector: { boolean: {} } }
      ]
    },
    {
      type: "expandable", name: "", title: "entities", icon: "mdi:format-list-bulleted",
      /* the nozzle diameter is chosen in the nozzle panel */
      schema: Object.keys(PPC_ENTITIES).filter((k) => k !== "nozzle_diameter").map(entity)
    }
  ];
}

/* Materials section of the editor: shown below the main form. */
function ppcMaterialsSchema() {
  return [
    { name: "show_materials", selector: { boolean: {} } },
    { name: "feeder_entity", selector: { entity: { filter: { domain: "sensor" } } } }
  ];
}

/* One slot row of the materials list. */
function ppcSlotSchema() {
  return [
    { name: "material_entity", required: true, selector: { entity: { filter: { domain: "sensor" } } } },
    { name: "active_entity", selector: { entity: { filter: { domain: "binary_sensor" } } } },
    { name: "name", selector: { text: {} } }
  ];
}

/* Nozzle panel of the editor. */
function ppcNozzleSchema() {
  return [
    { name: "show_nozzle", selector: { boolean: {} } },
    { name: "nozzle_diameter_entity", selector: { entity: { filter: { domain: "sensor" } } } },
    { name: "nozzle_hardened_entity", selector: { entity: { filter: { domain: "binary_sensor" } } } },
    { name: "nozzle_high_flow_entity", selector: { entity: { filter: { domain: "binary_sensor" } } } }
  ];
}

/* Light-DOM styles of the editor; every class starts with "ppc-". */
const PPC_EDITOR_CSS = `
.ppc-mat { display: block; margin-top: 24px; }
.ppc-mat + .ppc-mat { margin-top: 12px; }
.ppc-mat-body { display: flex; flex-direction: column; gap: 16px; padding: 12px 0 4px; }
.ppc-mat-hint { margin: 0; font-size: 13px; color: var(--secondary-text-color); }
.ppc-slots { display: flex; flex-direction: column; gap: 12px; }
.ppc-slots.ppc-none { display: none; }
.ppc-slot { border: 1px solid var(--divider-color); border-radius: 12px; padding: 4px 12px 12px; }
.ppc-slot-hd { display: flex; align-items: center; gap: 2px; min-height: 48px; }
.ppc-slot-hd .ppc-slot-t { flex: 1; font-weight: 500; color: var(--primary-text-color); }
.ppc-add { align-self: flex-start; }
`;

class PrusaLinkPrinterCardEditor extends HTMLElement {
  constructor() {
    super();
    this._rows = [];
  }

  setConfig(config) {
    this._config = Object.assign({}, config || {});
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._forms().forEach((f) => { f.hass = hass; });
    const lang = ppcLang(hass);
    if (this._form && lang !== this._lang) {
      this._lang = lang;
      this._form.schema = ppcEditorSchema();
      this._renderSide(true);
    }
  }

  _t(key, vars) { return ppcT(ppcLang(this._hass), key, vars); }

  _forms() {
    return [this._form, this._mform, this._nform].concat(this._rows.map((r) => r.form)).filter(Boolean);
  }

  _emit(cfg) {
    this._config = cfg;
    this.dispatchEvent(new CustomEvent("config-changed", { bubbles: true, composed: true, detail: { config: cfg } }));
    this._renderSide();
  }

  _renderSide(force) {
    this._renderMaterials(force);
    this._renderNozzle(force);
  }

  /* A new configuration where the options in keys take the given values
     (empty ones are left out) and every other option is unchanged. */
  _sideConfig(keys, values) {
    const cfg = {};
    Object.keys(this._config).forEach((k) => { if (keys.indexOf(k) < 0) cfg[k] = this._config[k]; });
    keys.forEach((k) => {
      const v = values[k];
      if (v !== undefined && v !== null && v !== "") cfg[k] = v;
    });
    return cfg;
  }

  /* A new configuration with the given materials options and every other
     option unchanged; the received configuration is never modified. */
  _matConfig(show, feeder, list) {
    return this._sideConfig(PPC_MAT_KEYS, { show_materials: show, feeder_entity: feeder, materials: list.length ? list : undefined });
  }

  _setSlots(list) {
    this._emit(this._matConfig(this._config.show_materials, this._config.feeder_entity, list));
  }

  _makeForm(schema, onValue) {
    const f = document.createElement("ha-form");
    f.computeLabel = (s) => this._t("ed_" + s.name);
    f.schema = schema;
    f.addEventListener("value-changed", (ev) => {
      ev.stopPropagation();
      onValue((ev.detail && ev.detail.value) || {});
    });
    if (this._hass) f.hass = this._hass;
    return f;
  }

  async _render() {
    await ppcEnsureHaForm();
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => {
        const lang = ppcLang(this._hass);
        if (s.title === "display") return ppcT(lang, "ed_display");
        if (s.title === "entities") return ppcT(lang, "ed_entities");
        return ppcT(lang, "ed_" + s.name);
      };
      this._form.computeHelper = (s) => (s.title === "entities" ? ppcT(ppcLang(this._hass), "ed_entities_hint") : undefined);
      this._form.addEventListener("value-changed", (ev) => {
        const cfg = Object.assign({}, ev.detail.value);
        Object.keys(cfg).forEach((k) => { if (cfg[k] === "" || cfg[k] === undefined) delete cfg[k]; });
        /* the materials and nozzle options belong to their own panels */
        PPC_MAT_KEYS.concat(PPC_NOZ_KEYS).forEach((k) => { delete cfg[k]; if (this._config[k] !== undefined) cfg[k] = this._config[k]; });
        this._emit(cfg);
      });
      this.appendChild(this._form);
      const style = document.createElement("style");
      style.textContent = PPC_EDITOR_CSS;
      this.appendChild(style);
      this._buildMaterials();
      this._buildNozzle();
    }
    this._lang = ppcLang(this._hass);
    this._form.schema = ppcEditorSchema();
    const data = Object.assign({}, PPC_DEFAULTS, this._config);
    PPC_MAT_KEYS.concat(PPC_NOZ_KEYS).forEach((k) => { delete data[k]; });
    this._form.data = data;
    if (this._hass) this._form.hass = this._hass;
    this._renderSide();
  }

  /* An expansion panel like the ones of ha-form, with a hint at the top. */
  _buildPanel(name, iconName) {
    const panel = document.createElement("ha-expansion-panel");
    panel.className = "ppc-mat";
    panel.dataset.panel = name;
    panel.setAttribute("outlined", "");
    const icon = document.createElement("ha-icon");
    icon.setAttribute("slot", "leading-icon");
    icon.setAttribute("icon", iconName);
    const body = document.createElement("div");
    body.className = "ppc-mat-body";
    const hint = document.createElement("p");
    hint.className = "ppc-mat-hint";
    body.appendChild(hint);
    panel.append(icon, body);
    this.appendChild(panel);
    return { panel: panel, body: body, hint: hint };
  }

  _buildNozzle() {
    const p = this._buildPanel("nozzle", "mdi:printer-3d-nozzle");
    this._nform = this._makeForm(ppcNozzleSchema(), (v) => {
      this._emit(this._sideConfig(PPC_NOZ_KEYS, ppcNozzleEdit(this._hass, this._config, v)));
    });
    p.body.appendChild(this._nform);
    this._noz = p;
  }

  _renderNozzle(force) {
    if (!this._noz) return;
    this._noz.panel.header = this._t("ed_nozzle");
    this._noz.panel.setAttribute("header", this._noz.panel.header);
    this._noz.hint.textContent = this._t("ed_nozzle_hint");
    if (force) this._nform.schema = ppcNozzleSchema();
    const data = { show_nozzle: this._config.show_nozzle !== false };
    PPC_NOZ_KEYS.slice(1).forEach((k) => { if (this._config[k]) data[k] = this._config[k]; });
    this._nform.data = data;
  }

  _buildMaterials() {
    const p = this._buildPanel("materials", "mdi:movie-roll");
    const panel = p.panel;
    const hint = p.hint;
    const body = p.body;
    this._mform = this._makeForm(ppcMaterialsSchema(), (v) => {
      this._emit(this._matConfig(v.show_materials !== false, v.feeder_entity, ppcMatList(this._config)));
    });
    const list = document.createElement("div");
    list.className = "ppc-slots";
    const add = document.createElement("ha-button");
    add.className = "ppc-add";
    add.addEventListener("click", () => this._setSlots(ppcSlotAdd(ppcMatList(this._config))));
    body.append(this._mform, list, add);
    this._mat = { panel: panel, hint: hint, list: list, add: add };
  }

  /* Rows are rebuilt only when their number changes (or the language), so a
     field being edited keeps the focus while the configuration round-trips. */
  _renderMaterials(force) {
    if (!this._mat) return;
    const m = this._mat;
    m.panel.header = this._t("ed_materials");
    m.panel.setAttribute("header", m.panel.header);
    m.hint.textContent = this._t("ed_materials_hint");
    m.add.textContent = this._t("ed_add_slot");
    if (force) this._mform.schema = ppcMaterialsSchema();
    const mdata = { show_materials: this._config.show_materials !== false };
    if (this._config.feeder_entity) mdata.feeder_entity = this._config.feeder_entity;
    this._mform.data = mdata;
    const items = ppcMatList(this._config);
    if (force || items.length !== this._rows.length) {
      m.list.innerHTML = "";
      this._rows = items.map((x, i) => this._buildRow(i));
      this._rows.forEach((r) => m.list.appendChild(r.el));
    }
    m.list.classList.toggle("ppc-none", !items.length);
    this._rows.forEach((r, i) => {
      const item = items[i] && typeof items[i] === "object" ? items[i] : {};
      const named = item.name !== undefined && item.name !== null && String(item.name) !== "";
      r.title.textContent = this._t("slot", { name: named ? item.name : i + 1 });
      r.up.disabled = i === 0;
      r.down.disabled = i === items.length - 1;
      r.form.data = Object.assign({}, item);
    });
  }

  _buildRow(i) {
    const el = document.createElement("div");
    el.className = "ppc-slot";
    const hd = document.createElement("div");
    hd.className = "ppc-slot-hd";
    const title = document.createElement("span");
    title.className = "ppc-slot-t";
    hd.appendChild(title);
    const button = (op, icon, label, run) => {
      const b = document.createElement("ha-icon-button");
      b.dataset.op = op;
      b.label = this._t(label);
      b.setAttribute("label", b.label);
      b.setAttribute("title", b.label);
      const ic = document.createElement("ha-icon");
      ic.setAttribute("icon", icon);
      b.appendChild(ic);
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!b.disabled) this._setSlots(run(ppcMatList(this._config)));
      });
      hd.appendChild(b);
      return b;
    };
    const up = button("up", "mdi:arrow-up", "ed_move_up", (l) => ppcSlotMove(l, i, -1));
    const down = button("down", "mdi:arrow-down", "ed_move_down", (l) => ppcSlotMove(l, i, 1));
    button("remove", "mdi:delete", "ed_remove", (l) => ppcSlotRemove(l, i));
    const form = this._makeForm(ppcSlotSchema(), (v) => {
      this._setSlots(ppcSlotEdit(this._hass, ppcMatList(this._config), i, v));
    });
    el.append(hd, form);
    return { el: el, form: form, title: title, up: up, down: down };
  }
}

/* ------------------------------------------------------------------ */
/* Registration                                                        */
/* ------------------------------------------------------------------ */

if (customElements.get(PPC_TAG)) {
  console.warn("PRUSALINK-PRINTER-CARD: another copy of the card is already loaded; remove the duplicate resource.");
} else {
  customElements.define(PPC_TAG, PrusaLinkPrinterCard);
  customElements.define(PPC_EDITOR_TAG, PrusaLinkPrinterCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: PPC_TAG,
    name: PPC_CARD_NAME,
    description: PPC_CARD_DESCRIPTION,
    preview: true,
    documentationURL: PPC_REPO_URL
  });
  console.info("%c PRUSALINK-PRINTER-CARD %c v" + PPC_VERSION + " ",
    "background:" + PPC_BANNER_COLOR + ";color:#fff;border-radius:4px 0 0 4px;padding:2px 6px",
    "background:#444;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px");
}
