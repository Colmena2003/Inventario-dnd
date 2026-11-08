/** El nombre de archivo de un icono de conjuro: «Tasha's Mind Whip» → «tasha-s-mind-whip». */
export const slugIcono = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
