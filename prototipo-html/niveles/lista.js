// Run Rooster Run · subniveles nuevos creados con el editor de escenarios (index.html#editor → «＋ Nuevo subnivel»).
// Cada nombre es un archivo de esta carpeta (sin .js). El editor la reescribe al guardar un subnivel nuevo.
// Los subniveles que ya vienen en el juego (1-1 … 1-5) se cargan aparte desde index.html.
window.RR_NIVELES_EXTRA=[];
// se cargan aquí mismo, mientras se lee la página (así funciona también abriendo el archivo directo, sin servidor)
for(const f of window.RR_NIVELES_EXTRA)if(/^[\w-]+$/.test(f))document.write('<script src="niveles/'+f+'.js"><\/script>');
