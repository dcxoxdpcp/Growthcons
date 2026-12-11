import repuestos from './repuestos.js';
import seguros from './seguros.js';
import serviciosIndustriales from './servicios_industriales.js';
import asesoriaImagen from './asesoria_imagen.js';
import fitnessCorporativo from './fitness_corporativo.js';
import bienestarPsicologico from './bienestar_psicologico.js';
import freelancersB2b from './freelancers_b2b.js';

export const PACKS = [
  repuestos,
  seguros,
  serviciosIndustriales,
  asesoriaImagen,
  fitnessCorporativo,
  bienestarPsicologico,
  freelancersB2b,
];

export const DEFAULT_PACK_ID = 'freelancers_b2b';

export function getPack(id) {
  return PACKS.find((p) => p.id === id) || null;
}
