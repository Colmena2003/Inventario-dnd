import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { BarreraErrores } from './ui/BarreraErrores';
import { vigilarVersionNueva } from './ui/versionNueva';
import { CofreProvider } from './store/cofre';
import { aplicarTemaGuardado } from './ui/Configuracion';
import { CuotaLlena } from './domain/imagenes';
import { vigilarImagenes } from './ui/Imagen';
import { vigilarArchivosSueltos } from './ui/soltarArchivos';
import { protegerDelTraductor } from './ui/traductor';
import './styles/cifras.css';
import './styles/tema.css';
import './styles/sistema.css';
import './styles/app.css';
import './styles/individual.css';
import './styles/monedas.css';
import './styles/editor.css';
import './styles/despensa.css';
import './styles/estadisticas.css';
import './styles/uso.css';
import './styles/biblioteca.css';
import './styles/dados.css';
import './styles/critico.css';
import './styles/bolsas.css';
import './styles/chat.css';
import './styles/roles.css';
import './styles/reglas.css';
import './styles/inicio.css';
import './styles/herramientas.css';
import './styles/compendio.css';
import './styles/ficha.css';
import './styles/fichaPestanas.css';
import './styles/rasgos.css';
import './styles/editorConjuro.css';
import './styles/combate.css';
import './styles/encuentro.css';
import './styles/creador.css';
import './styles/asistente.css';
import './styles/subirNivel.css';
import './styles/mesa.css';
import './styles/token.css';
import './styles/barraMano.css';
import './styles/hud.css';
import './styles/hudInfo.css';
import './styles/tarjetaObjeto.css';
import './styles/iniciativa.css';

// Antes de pintar nada: que el traductor del navegador no tumbe la app (ui/traductor.ts)
protegerDelTraductor();
aplicarTemaGuardado();
vigilarVersionNueva();
vigilarImagenes();
vigilarArchivosSueltos();
// Una subida frenada por la cuota ya ha avisado en el pie (store/areas/ficha.ts): no es un fallo de la app
window.addEventListener('unhandledrejection', (e) => { if (e.reason instanceof CuotaLlena) e.preventDefault(); });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CofreProvider>
      <BarreraErrores donde="la aplicación">
        <App />
      </BarreraErrores>
    </CofreProvider>
  </StrictMode>,
);
