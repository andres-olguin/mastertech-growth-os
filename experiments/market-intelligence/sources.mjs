// Registro de fuentes. Una fuente solo se puede importar si está aquí y su modo coincide con el de la base:
//  real:false -> solo base sintética · real:true -> solo base real cifrada (nunca mezclar).
// "verificacion" refleja lo comprobado en la investigación del 2026-12-14 (ver docs/FUENTES.md); NO es dictamen legal.
export const SOURCES = Object.freeze({
  sintetico: { real: false, pais: "*", licencia: "Datos ficticios del repositorio", atribucion: "", verificacion: "n/a" },
  denue_inegi: { real: true, pais: "MX", licencia: "Términos de libre uso de la información del INEGI", atribucion: "Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE)",
    terminos: "https://www.inegi.org.mx/inegi/terminos.html", verificacion: "parcial: términos generales leídos en búsqueda; confirmar que cubren la API/descarga usada" },
  ocds: { real: true, pais: "*", licencia: "Según el publicador (ChileCompra: CC0 reportado por Open Contracting Partnership)", atribucion: "Fuente: datos de contrataciones públicas del publicador OCDS",
    terminos: "https://data.open-contracting.org/en/publication/144", verificacion: "pendiente: confirmar licencia oficial del publicador antes de uso real" },
  osm: { real: true, pais: "*", licencia: "ODbL 1.0", atribucion: "© OpenStreetMap contributors (ODbL)",
    terminos: "https://www.openstreetmap.org/copyright", verificacion: "parcial: ODbL leída; uso interno sin republicar la base; respetar política de Overpass si se consulta en línea" },
  csv_manual: { real: true, pais: "*", licencia: "Datos propios o con autorización de quien los carga (relaciones existentes, referidos, entrantes)", atribucion: "",
    terminos: "", verificacion: "responsabilidad de quien carga: registrar base de licitud y opt-out por empresa" },
});
export const allowedFor = real => Object.entries(SOURCES).filter(([, s]) => s.real === real).map(([id]) => id);
