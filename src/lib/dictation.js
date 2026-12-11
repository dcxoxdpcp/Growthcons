// Dictado por voz a través de la capacidad "dictation" de la página publicada en claude.ai.
// Fuera de ese visor (o en navegadores sin soporte) resuelve null y la UI oculta el micrófono.
let promise;
export function getDictation() {
  if (!promise) {
    promise = typeof window !== 'undefined' && window.claude?.use
      ? window.claude.use('dictation').catch(() => null)
      : Promise.resolve(null);
  }
  return promise;
}
