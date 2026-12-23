import type { Novedad } from '../novedades';

export default {
  id: '2026-12-23-2320',
  titulo: 'Monedas en el suelo, vendedores de carne y hueso y mejor en tableta',
  cambios: [
    { tipo: 'nuevo', texto: 'Ya hay monedas sueltas en el mapa: al cogerlas van a tu bolsa o a la común. Para dejar tú algunas, abre tu bolsa › «Pasar» › «Al suelo».' },
    { tipo: 'nuevo', texto: 'Una criatura del mapa puede llevar una tienda: pulsa en la bolsa de su esquina para entrar. Va con ella cuando se mueve.' },
    { tipo: 'nuevo', texto: 'En tableta, mantener el dedo sobre un token, un cofre o un objeto abre su menú, como el clic derecho.' },
    { tipo: 'nuevo', texto: 'Para el Máster: las monedas se ponen desde «Botín y tiendas» › «Objetos», y si el botín de una criatura dice «2d6 po», al soltarlo caen monedas de verdad.' },
    { tipo: 'arreglo', texto: 'La bolsa de monedas de la hoja no se abría dentro de la Mesa.' },
    { tipo: 'arreglo', texto: 'El aviso de los cofres tapaba la tienda y la hoja del personaje.' },
  ],
} satisfies Novedad;
