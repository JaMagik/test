// PDF template sets mapping - mirrors the original pdfTemplateSets.js from Kaman_oferty
// Paths are relative to the pdf-templates storage bucket

const commonContactPage = 'common/5_kontakt.pdf';
const groupPage = 'common/8_grupa_kaman_uslugi_pdf.pdf';
const groupPage2 = 'common/7_grupa_kaman_pdf.pdf';
const oNas = 'common/O_grupie.pdf';
const oNasNest = 'common/O_grupie_NEST.pdf';
const contactNest = 'common/kontakt_NEST.pdf';
const coRobimyNest = 'common/Co_robimy_NEST.pdf';

const commonEnergySuffix = [oNas, groupPage, groupPage2, commonContactPage];
const commonNestSuffix = [oNasNest, coRobimyNest, contactNest];

const defaultTemplatePaths = [
  'common/1_okladka.pdf',
  'common/3_katalog_PUZ.pdf',
  'common/4_opcje.pdf',
  commonContactPage,
];

export const pdfTemplateSets: Record<string, string[] | Record<string, string[]>> = {
  // --- GRZEJNIKI ---
  'DIAMOND': [
    'diamond/1_okladka_grzejniki.pdf',
    'diamond/2_katalog_diamond_stalowe.pdf',
    'diamond/3_katalog_diamond_aluminiowe.pdf',
    ...commonEnergySuffix,
  ],

  // --- MITSUBISHI (Pompy Ciepła) ---
  'Mitsubishi-cylinder': [
    'mitsubishi/standard-cylinder/1_okladka.pdf',
    'mitsubishi/standard-cylinder/3.1_wewnetrzna_zubadan_ds.pdf',
    'mitsubishi/standard-cylinder/3.2_wewnetrzna_zubadan_ds.pdf',
    'mitsubishi/standard-cylinder/3.3_wewnetrzna_zubadan_ds.pdf',
    'mitsubishi/standard-cylinder/4.1_cylinder_standard.pdf',
    'mitsubishi/standard-cylinder/4.2_cylinder_standard.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-cylinder-PUZ': [
    'mitsubishi/zubadan-cylinder/1_okladka.pdf',
    'mitsubishi/zubadan-cylinder/3_katalog_PUZ-1.pdf',
    'mitsubishi/zubadan-cylinder/3_katalog_PUZ-2.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-cylinder-PUZ-1F': [
    'mitsubishi/zubadan-cylinder-1f/1_okladka.pdf',
    'mitsubishi/zubadan-cylinder/3_katalog_PUZ-1.pdf',
    'mitsubishi/zubadan-cylinder/3_katalog_PUZ-2.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-hydrobox': [
    'mitsubishi/standard-hydrobox/1_okladka.pdf',
    'mitsubishi/standard-hydrobox/3.1_wewnetrzna_zubadan_ds.pdf',
    'mitsubishi/standard-hydrobox/3.2_wewnetrzna_zubadan_ds.pdf',
    'mitsubishi/standard-hydrobox/3.3_wewnetrzna_zubadan_ds.pdf',
    'mitsubishi/standard-hydrobox/3.1_wewnetrzna_hydrobox_ds.pdf',
    'mitsubishi/standard-hydrobox/3.2_wewnetrzna_hydrobox_ds.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-hydrobox-PUZ': [
    'mitsubishi/zubadan-hydrobox/1_okladka.pdf',
    'mitsubishi/zubadan-hydrobox/3_katalog_PUZ-1.pdf',
    'mitsubishi/zubadan-hydrobox/3_katalog_PUZ-2.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-hydrobox-PUZ-1F': [
    'mitsubishi/zubadan-hydrobox/1_okladka.pdf',
    'mitsubishi/zubadan-hydrobox-1f/3_katalog_PUZ-1.pdf',
    'mitsubishi/zubadan-hydrobox-1f/3_katalog_PUZ-2.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-ecoinverter': [
    'mitsubishi/ecoinverter-cylinder/1_okladka.pdf',
    'mitsubishi/ecoinverter-cylinder/3.1_ecoinverter_zewnetrzna.pdf',
    'mitsubishi/ecoinverter-cylinder/3.2_ecoinverter_zewnetrzna.pdf',
    'mitsubishi/ecoinverter-cylinder/3.3_ecoinverter_wewnetrzna.pdf',
    'mitsubishi/ecoinverter-cylinder/3.4_ecoinverter_wewnetrzna.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-ecoinverter-hydrobox': [
    'mitsubishi/ecoinverter-hydrobox/1_okladka.pdf',
    'mitsubishi/ecoinverter-hydrobox/3.1_ecoinverter_zewnetrzna.pdf',
    'mitsubishi/ecoinverter-hydrobox/3.2_ecoinverter_zewnetrzna.pdf',
    'mitsubishi/ecoinverter-hydrobox/3.3_ecoinverter_wewnetrzna.pdf',
    ...commonEnergySuffix,
  ],
  'Mitsubishi-hp': [
    'mitsubishi/ecoinverter-hydrobox/1_okladka.pdf',
    'mitsubishi/hyper-heating/2_hyper_heating_ds.pdf',
    ...commonEnergySuffix,
  ],

  // --- MITSUBISHI KLIMA ---
  'MITSUBISHI AY': [
    'mitsubishi/ay/1_okladka.pdf',
    'mitsubishi/ay/ay_datasheet_1.pdf',
    'mitsubishi/ay/ay_datasheet_2.pdf',
    ...commonEnergySuffix,
  ],
  'MITSUBISHI HR': [
    'mitsubishi/hr/1_okladka.pdf',
    'mitsubishi/hr/karta-katalogowa-mitsubishi-hr.pdf',
    ...commonEnergySuffix,
  ],

  // --- TOSHIBA ---
  'Toshiba 3F': [
    'toshiba/3-fazowe/1_okladka.pdf',
    'toshiba/3-fazowe/3_katalog.pdf',
    ...commonEnergySuffix,
  ],
  'Toshiba 1F': [
    'Toshiba/1-fazowe/1_okladka.pdf',
    'Toshiba/1-fazowe/karta_katalogowa_toshiba_1.pdf',
    'Toshiba/1-fazowe/karta_katalogowa_toshiba_2.pdf',
    'Toshiba/1-fazowe/karta_katalogowa_toshiba_3.pdf',
    'Toshiba/1-fazowe/karta_katalogowa_toshiba_4.pdf',
    ...commonEnergySuffix,
  ],

  // --- ATLANTIC ---
  'ATLANTIC': [
    'atlantic/extensa-ai-duo/1_okladka.pdf',
    'atlantic/extensa-ai-duo/3_katalog.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-HYDROBOX': [
    'atlantic/excelia-ai-hydrobox/1_okladka.pdf',
    'atlantic/excelia-ai-hydrobox/3_katalog.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-EXTENSA': [
    'atlantic/extensa-hydrobox/1_okladka.pdf',
    'atlantic/extensa-hydrobox/atlantic_extensa_hydrobox.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-EXTENSA-S': [
    'atlantic/extensa-s/1_okladka.pdf',
    'atlantic/extensa-s/atlantic_extensa_s_katalog.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-EXTENSA-S-DUO': [
    'atlantic/extensa-s-duo/1_okladka.pdf',
    'atlantic/extensa-s-duo/atlantic_extensa_s_duo_katalog.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-EXTENSA-CYLINDER': [
    'atlantic/extensa-cylinder/1_okladka.pdf',
    'atlantic/extensa-cylinder/EXTENSA-AI-DUO-R32-KARTA-KATALOGOWA-1.pdf',
    'atlantic/extensa-cylinder/EXTENSA-AI-DUO-R32-KARTA-KATALOGOWA-2.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-M-DUO': [
    'atlantic/s-tri-duo/1_okladka.pdf',
    'atlantic/s-duo/3.1_atlantic_s_duo.pdf',
    'atlantic/s-duo/3.2_atlantic_s_duo.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-EXCELIA': [
    'atlantic/excelia-tri/1_okladka.pdf',
    'atlantic/excelia-tri/3.1_atlantic_excelia_tri.pdf',
    'atlantic/excelia-tri/3.2_atlantic_excelia_tri.pdf',
    ...commonEnergySuffix,
  ],
  'ATLANTIC-S': [
    'atlantic/s-duo/1_okladka.pdf',
    'atlantic/s-tri-duo/3.1_atlantic_s_duo.pdf',
    'atlantic/s-tri-duo/3.2_atlantic_s_duo.pdf',
    ...commonEnergySuffix,
  ],

  // --- VIESSMANN ---
  'VIESSMANN': [
    'viessmann/1_okladka.pdf',
    'viessmann/viessman.ds1.pdf',
    'viessmann/viessman.ds2.pdf',
    'viessmann/viessman.ds3.pdf',
    oNas,
    'viessmann/3_katalog.pdf',
    groupPage,
    groupPage2,
    commonContactPage,
  ],

  // --- NIBE ---
  'NIBE F2120': [
    'nibe/f2120/1_okladka.pdf',
    'nibe/f2120/3_katalog_f2120.pdf',
    ...commonEnergySuffix,
  ],
  'NIBE12': [
    'nibe/f1245-gruntowa/1_okladka.pdf',
    'nibe/f1245-gruntowa/3_katalog.pdf',
    ...commonEnergySuffix,
  ],

  // --- KAISAI ---
  'Kaisai': [
    'kaisai/1_okladka.pdf',
    'kaisai/karta_produktu_kaisai_1.pdf',
    'kaisai/karta_produktu_kaisai_2.pdf',
    ...commonEnergySuffix,
  ],

  // --- PANASONIC ---
  'Panasonic-HP-cylinder-1f': [
    'Panasonic/Seria-HP-cylinder-1f/1_okladka.pdf',
    'Panasonic/Seria-HP-cylinder-1f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-HP-cylinder-1f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-HP-cylinder-1f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],
  'Panasonic-HP-cylinder-3f': [
    'Panasonic/Seria-HP-cylinder-3f/1_okladka.pdf',
    'Panasonic/Seria-HP-cylinder-3f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-HP-cylinder-3f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-HP-cylinder-3f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],
  'Panasonic-HP-hydrobox-1f': [
    'Panasonic/Seria-HP-hydrobox-1f/1_okladka.pdf',
    'Panasonic/Seria-HP-hydrobox-1f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-HP-hydrobox-1f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-HP-hydrobox-1f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],
  'Panasonic-HP-hydrobox-3f': [
    'Panasonic/Seria-HP-hydrobox-3f/1_okladka.pdf',
    'Panasonic/Seria-HP-hydrobox-3f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-HP-hydrobox-3f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-HP-hydrobox-3f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],
  'Panasonic-K-cylinder-1f': [
    'Panasonic/Seria-K-cylinder-1f/1_okladka.pdf',
    'Panasonic/Seria-K-cylinder-1f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-K-cylinder-1f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-K-cylinder-1f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],
  'Panasonic-K-cylinder-3f': [
    'Panasonic/Seria-K-cylinder-3f/1_okladka.pdf',
    'Panasonic/Seria-K-cylinder-3f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-K-cylinder-3f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-K-cylinder-3f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],
  'Panasonic-K-hydrobox-1f': [
    'Panasonic/Seria-K-hydrobox-1f/1_okladka.pdf',
    'Panasonic/Seria-K-hydrobox-1f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-K-hydrobox-1f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-K-hydrobox-1f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],
  'Panasonic-K-hydrobox-3f': [
    'Panasonic/Seria-K-hydrobox-3f/1_okladka.pdf',
    'Panasonic/Seria-K-hydrobox-3f/Ulotka Panasonic Aquarea serii K-1.pdf',
    'Panasonic/Seria-K-hydrobox-3f/Ulotka Panasonic Aquarea serii K-2.pdf',
    'Panasonic/Seria-K-hydrobox-3f/Ulotka Panasonic Aquarea serii K-3.pdf',
    ...commonEnergySuffix,
  ],

  // --- KOTŁY NA PELLET ---
  'LAZAR': [
    'kotly-pellet/lazar/1_okladka.pdf',
    'kotly-pellet/lazar/lazar.ds1.pdf',
    'kotly-pellet/lazar/lazar.ds2.pdf',
    'kotly-pellet/lazar/lazar.ds3.pdf',
    ...commonEnergySuffix,
  ],
  'Viessmann Easypell': [
    'kotly-pellet/viessmann-easypell/1_okladka.pdf',
    'kotly-pellet/viessmann-easypell/2_katalog.pdf',
    ...commonEnergySuffix,
  ],
  'Kotlospaw Slimko Plus': [
    'kotly-pellet/kotlospaw-slimko-plus/1_okladka.pdf',
    'kotly-pellet/kotlospaw-slimko-plus/slimko_plus_karta_katalogowa_1.pdf',
    'kotly-pellet/kotlospaw-slimko-plus/slimko_plus_karta_katalogowa_2.pdf',
    ...commonEnergySuffix,
  ],
  'Kotlospaw duoko': [
    'kotly-pellet/kotlospaw-duoko/1_okladka.pdf',
    'kotly-pellet/kotlospaw-duoko/kotlospaw_duoko_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'Kotlospaw slimko plus niski': [
    'kotly-pellet/kotlospaw-slimko-plus-niski/1_okladka.pdf',
    'kotly-pellet/kotlospaw-slimko-plus-niski/slimko_plus_karta_katalogowa_1.pdf',
    'kotly-pellet/kotlospaw-slimko-plus-niski/slimko_plus_karta_katalogowa_2.pdf',
    ...commonEnergySuffix,
  ],
  'QMPELL': {
    '8 kW': [
      'kotly-pellet/qmpell-evo/1_okladka_standard.pdf',
      'kotly-pellet/qmpell-evo/karta_katalogowa_qmpell1.pdf',
      'kotly-pellet/qmpell-evo/karta_katalogowa_qmpell2.pdf',
      ...commonEnergySuffix,
    ],
    'default': [
      'kotly-pellet/qmpell-evo/1_okladka_8kW.pdf',
      'kotly-pellet/qmpell-evo/karta_katalogowa_qmpell1.pdf',
      'kotly-pellet/qmpell-evo/karta_katalogowa_qmpell2.pdf',
      ...commonEnergySuffix,
    ],
  },

  // --- KOTŁY HYBRYDOWE ---
  'Kotlospaw drewko hybrid': [
    'kotly-pellet/kotlospaw-drewko-hybrid/1_okladka.pdf',
    'kotly-pellet/kotlospaw-drewko-hybrid/kotlospaw_drewko_plus_ds1.pdf',
    'kotly-pellet/kotlospaw-drewko-hybrid/kotlospaw_drewko_plus_ds2.pdf',
    ...commonEnergySuffix,
  ],
  'Kotlospaw drewko plus': [
    'kotly-pellet/kotlospaw-drewko-plus/1_okladka.pdf',
    'kotly-pellet/kotlospaw-drewko-plus/kotlospaw_drewko_plus_ds1.pdf',
    'kotly-pellet/kotlospaw-drewko-plus/kotlospaw_drewko_plus_ds2.pdf',
    ...commonEnergySuffix,
  ],

  // --- VIVAX ---
  'VIVAX Y-Design': [
    'vivax/1_okladka_y_design.pdf',
    'vivax/Karta katalogowa Y-Design-1.pdf',
    'vivax/Karta katalogowa Y-Design-1.pdf',
    ...commonEnergySuffix,
  ],
  'VIVAX H-Design': [
    'vivax/1_okladka_h_design.pdf',
    'vivax/Karta katalogowa H-Design-1.pdf',
    'vivax/Karta katalogowa H-Design-2.pdf',
    ...commonEnergySuffix,
  ],
  'VIVAX Q-Design': [
    'vivax/1_okladka_q_design.pdf',
    'vivax/Karta katalogowa Q-Design-1.pdf',
    'vivax/Karta katalogowa Q-Design-2.pdf',
    ...commonEnergySuffix,
  ],
  'VIVAX M-Design': [
    'vivax/1_okladka_M_design.pdf',
    'vivax/Karta katalogowa M-Design.pdf',
    ...commonEnergySuffix,
  ],
  'VIVAX N-Design': [
    'vivax/1_okladka_n_design.pdf',
    'vivax/Karta katalogowa N-Design-1.pdf',
    'vivax/Karta katalogowa N-Design-2.pdf',
    ...commonEnergySuffix,
  ],

  // --- REKUPERACJA ---
  'AERIS_350': [
    'recuperation/aeris/1_okladka.pdf',
    'recuperation/aeris/Aeris_ds1.pdf',
    'recuperation/aeris/Aeris_ds2.pdf',
    ...commonEnergySuffix,
  ],
  'AERIS_450': [
    'recuperation/aeris/1_okladka.pdf',
    'recuperation/aeris/Aeris_ds1.pdf',
    'recuperation/aeris/Aeris_ds2.pdf',
    ...commonEnergySuffix,
  ],
  'AERIS_600': [
    'recuperation/aeris/1_okladka.pdf',
    'recuperation/aeris/Aeris_ds1.pdf',
    'recuperation/aeris/Aeris_ds2.pdf',
    ...commonEnergySuffix,
  ],
  'EXPRE_XV_300': [
    'recuperation/expre-xv/1_okladka.pdf',
    'recuperation/expre-xv/expre_xv_ds1.pdf',
    'recuperation/expre-xv/expre_xv_ds2.pdf',
    ...commonEnergySuffix,
  ],
  'EXPRE_XV_450': [
    'recuperation/expre-xv/1_okladka.pdf',
    'recuperation/expre-xv/expre_xv_ds1.pdf',
    'recuperation/expre-xv/expre_xv_ds2.pdf',
    ...commonEnergySuffix,
  ],
  'EXPRE_XV_600': [
    'recuperation/expre-xv/1_okladka.pdf',
    'recuperation/expre-xv/expre_xv_ds1.pdf',
    'recuperation/expre-xv/expre_xv_ds2.pdf',
    ...commonEnergySuffix,
  ],
  'THESSLAGREEN_AIRPACK_500V': [
    'recuperation/thesslagreen/1_okladka.pdf',
    'recuperation/thesslagreen/airpack_500v_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'DOMEKT_R450VC6M': [
    'recuperation/domekt/1_okladka.pdf',
    'recuperation/domekt/r450vc6m_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'DOMEKT_R350': [
    'recuperation/domekt/1_okladka.pdf',
    'recuperation/domekt/r350_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'DOMEKT_R400': [
    'recuperation/domekt/1_okladka.pdf',
    'recuperation/domekt/r400_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'DOMEKT_R600': [
    'recuperation/domekt/1_okladka.pdf',
    'recuperation/domekt/r600_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'VUTR_VEC_280_V_EC': [
    'recuperation/vutr-vec/1_okladka.pdf',
    'recuperation/vutr-vec/vutr_vec_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'VUTR_VEC_280_VE_EC': [
    'recuperation/vutr-vec/1_okladka.pdf',
    'recuperation/vutr-vec/vutr_vec_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'VUTR_VEC_400_V_EC': [
    'recuperation/vutr-vec/1_okladka.pdf',
    'recuperation/vutr-vec/vutr_vec_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'VUTR_VEC_400_VE_EC': [
    'recuperation/vutr-vec/1_okladka.pdf',
    'recuperation/vutr-vec/vutr_vec_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'VUTR_VEC_600_V_EC': [
    'recuperation/vutr-vec/1_okladka.pdf',
    'recuperation/vutr-vec/vutr_vec_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'VUTR_VEC_600_VE_EC': [
    'recuperation/vutr-vec/1_okladka.pdf',
    'recuperation/vutr-vec/vutr_vec_ds1.pdf',
    ...commonEnergySuffix,
  ],
  'DRAFTON_PRO_225': [
    'recuperation/drafton/1_okladka.pdf',
    'recuperation/drafton/ds_drafton_1.pdf',
    'recuperation/drafton/ds_drafton_2.pdf',
    ...commonEnergySuffix,
  ],
  'DRAFTON_PRO_325': [
    'recuperation/drafton/1_okladka.pdf',
    'recuperation/drafton/ds_drafton_1.pdf',
    'recuperation/drafton/ds_drafton_2.pdf',
    ...commonEnergySuffix,
  ],
  'DRAFTON_PRO_450': [
    'recuperation/drafton/1_okladka.pdf',
    'recuperation/drafton/ds_drafton_1.pdf',
    'recuperation/drafton/ds_drafton_2.pdf',
    ...commonEnergySuffix,
  ],
  'DRAFTON_PRO_600': [
    'recuperation/drafton/1_okladka.pdf',
    'recuperation/drafton/ds_drafton_1.pdf',
    'recuperation/drafton/ds_drafton_2.pdf',
    ...commonEnergySuffix,
  ],
  'PRANA_ORIGAMI_150': [
    'recuperation/prana/1_okladka.pdf',
    'recuperation/prana/Katalog-produktow-prana-1.pdf',
    'recuperation/prana/Katalog-produktow-prana-2.pdf',
    ...commonEnergySuffix,
  ],
  'PRANA_ORIGAMI_200G': [
    'recuperation/prana/1_okladka.pdf',
    'recuperation/prana/Katalog-produktow-prana-1.pdf',
    'recuperation/prana/Katalog-produktow-prana-2.pdf',
    ...commonEnergySuffix,
  ],
  'PRANA_ORIGAMI_200C': [
    'recuperation/prana/1_okladka.pdf',
    'recuperation/prana/Katalog-produktow-prana-1.pdf',
    'recuperation/prana/Katalog-produktow-prana-2.pdf',
    ...commonEnergySuffix,
  ],

  // --- FOTOWOLTAIKA ---
  'PV': [
    'photovoltaics/1_okladka.pdf',
    ...commonEnergySuffix,
  ],

  // --- NEST (okna, drzwi, bramy) ---
  'OKNA_NEST': [
    'okna_nest/1_okladka.pdf',
    ...commonNestSuffix,
  ],
  'DRZWI': [
    'doors/1_okladka.pdf',
    ...commonNestSuffix,
  ],
  'BRAMY': [
    'garage_doors/1_okladka.pdf',
    ...commonNestSuffix,
  ],

  // --- CUSTOM ---
  'custom': [
    'recuperation/ogolny_rekuperacja.pdf',
    ...commonEnergySuffix,
  ],
};

export function getTemplatePathsForDevice(deviceType: string, model?: string): string[] {
  const templateSet = pdfTemplateSets[deviceType];

  if (templateSet && typeof templateSet === 'object' && !Array.isArray(templateSet)) {
    return (templateSet as Record<string, string[]>)[model || ''] || 
           (templateSet as Record<string, string[]>)['default'] || 
           defaultTemplatePaths;
  }

  return (templateSet as string[]) || defaultTemplatePaths;
}
