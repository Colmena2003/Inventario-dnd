import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1800',
  titulo: 'La luz y el sol cuentan para más criaturas',
  cambios: [
    { tipo: 'nuevo', texto: 'Un vampiro que empieza su turno al sol recibe su daño radiante con un botón, y el de 2014 no regenera mientras esté al sol.' },
    { tipo: 'arreglo', texto: 'Las criaturas con Light Sensitivity atacan con desventaja si les da luz brillante: de día, al sol o con una antorcha cerca.' },
    { tipo: 'nuevo', texto: 'Shadow Stealth: en penumbra u oscuridad, la criatura se esconde como acción adicional, y la sombra de 2014 lo hace con +6.' },
  ],
} satisfies Novedad;
