// Texto de contexto que se añade a cada evaluación: perfil de la empresa del vendedor y del cliente del ejercicio.
const FIELDS = [
  ['productos', 'Productos y servicios'],
  ['diferenciadores', 'Diferenciadores'],
  ['precios', 'Precios y condiciones'],
  ['casos', 'Casos de éxito y pruebas'],
  ['objeciones', 'Objeciones frecuentes de sus clientes'],
];

export function companyContext(org, pack, profile) {
  const lines = [`PERFIL DE LA EMPRESA DEL VENDEDOR: ${org.name}. Rubro: ${pack.name}. ${pack.seller}`];
  for (const [k, label] of FIELDS) if (profile?.[k]?.trim()) lines.push(`- ${label}: ${profile[k].trim()}`);
  return lines.join('\n');
}

export function buyerContext(buyer) {
  if (!buyer) return '';
  return `INTERLOCUTOR: ${buyer.role} (${buyer.org}). ${buyer.description}
- Dolores: ${buyer.pains.join('; ')}
- Valora: ${buyer.priorities.join('; ')}
- Objeciones típicas: ${buyer.objections.join(' | ')}`;
}

export const profileCompleteness = (profile) => FIELDS.filter(([k]) => profile?.[k]?.trim()).length / FIELDS.length;
export const PROFILE_FIELDS = FIELDS;
