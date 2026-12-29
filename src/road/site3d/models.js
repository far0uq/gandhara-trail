// SPIKE: which 3D model each site has, by its id (look.js paints it).
import { buildTaxilaMuseum } from "./taxilaMuseum.js";
import { buildDharmarajika } from "./dharmarajika.js";
import { buildJaulian } from "./jaulian.js";
import { buildBhamala } from "./bhamala.js";
import { buildGurudwara } from "./gurudwara.js";
import { buildHundMuseum } from "./hundMuseum.js";
import { buildAzizDheri } from "./azizDheri.js";
import { buildPeshawarMuseum } from "./peshawarMuseum.js";
import { buildSethiHouse } from "./sethiHouse.js";
import { buildKhyberPass } from "./khyberPass.js";
import { buildShapola } from "./shapola.js";
import { buildTakhtIBahi } from "./takhtIBahi.js";
import { buildAshokaEdicts } from "./ashokaEdicts.js";
import { buildJamalGarhi } from "./jamalGarhi.js";
import { buildBarikot } from "./barikot.js";
import { buildUdegramMosque } from "./udegramMosque.js";
import { buildSaiduStupa } from "./saiduStupa.js";
import { buildSwatMuseum } from "./swatMuseum.js";
import { buildAmlukDara } from "./amlukDara.js";

export const MODELS = {
  "taxila-museum": buildTaxilaMuseum,
  dharmarajika: buildDharmarajika,
  julian: buildJaulian,
  "bhamala-stupa": buildBhamala,
  "gurudwara-sri-panja-sahib": buildGurudwara,
  "hund-museum": buildHundMuseum,
  "aziz-dheri": buildAzizDheri,
  "peshawar-museum": buildPeshawarMuseum,
  "gor-ghatri": buildSethiHouse,
  "khyber-pass": buildKhyberPass,
  "shapola-stupa": buildShapola,
  "takht-i-bahi": buildTakhtIBahi,
  "ashoka-rock-edicts": buildAshokaEdicts,
  "jamal-ghari": buildJamalGarhi,
  "baziri-barikot": buildBarikot,
  "ghaznavi-mosque": buildUdegramMosque,
  "saidu-stupa": buildSaiduStupa,
  "swat-museum": buildSwatMuseum,
  "amluk-dara-stupa": buildAmlukDara,
};

/** Whether a site has a 3D model to show. */
export const hasModel = (id) => Boolean(MODELS[id]);
