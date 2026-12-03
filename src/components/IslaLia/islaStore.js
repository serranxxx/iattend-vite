/*
  Estado del aviso de Lia estilo Dynamic Island (IslaLia.jsx lo pinta,
  avisoIsla.jsx → mostrarIsla lo cambia). Una sola isla a la vez.
*/
let actual = null // { id, estado, texto, saliendo }
const oyentes = new Set()

export const leerIsla = () => actual
export const suscribirIsla = (f) => { oyentes.add(f); return () => oyentes.delete(f) }
export const ponerIsla = (valor) => { actual = valor; oyentes.forEach((f) => f()) }
