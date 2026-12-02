import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1335',
  titulo: 'Registro de PNJ: lo que sabe el Máster y lo que sabe la party',
  cambios: [
    { tipo: 'nuevo', texto: 'Pestaña «Personajes conocidos» en el cofre: la gente que la party ha conocido, con su cargo, región, facción, relaciones y notas. Se puede filtrar por región y por facción.' },
    { tipo: 'nuevo', texto: 'Cualquiera que juegue puede apuntar a alguien que haya conocido, cambiar lo que se sabe de él y escribir notas firmadas con su personaje. Cada uno borra solo lo que apuntó él.' },
    { tipo: 'nuevo', texto: 'Máster: en la Mesa, PNJ guarda ahora región, facción, estado, actitud, relaciones entre ellos, notas y lo que solo sabes tú. Un PNJ ya no necesita ficha de juego: se la puedes dar después, con el asistente o a mano.' },
    { tipo: 'nuevo', texto: 'Máster: «Pasar a la party» lo apunta en «Personajes conocidos» con lo que elijas (región y facción, relaciones, notas, estado y actitud, raza y clase), para toda la party o solo para algunos personajes. Lo de «Solo tú» no pasa nunca.' },
    { tipo: 'nuevo', texto: 'Las relaciones con alguien que la party aún no conoce no se ven: aparecen solas el día que el Máster le pase también a esa persona.' },
  ],
} satisfies Novedad;
