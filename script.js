/**
 * ========================================
 * SCRIPT PRINCIPAL - COM AUTOPLAY MANAGER
 * ========================================
 * 
 * Este é o seu script.js original com a integração
 * da solução de autoplay robusta.
 */

// ========================================
// 1. VIDEO AUTOPLAY MANAGER
// ========================================

/**
 * Classe para gerenciar autoplay de vídeos
 * Garante reprodução automática mesmo em mobile
 */
class VideoAutoplayManager {
  constructor(options = {}) {
    this.config = {
      videoSelector: 'video',
      checkInterval: 500,
      maxRetries: 5,
      retryDelay: 1000,
      debug: true,
      onPlaySuccess: null,
      onPlayFailed: null,
      onAutoplayBlocked: null,
      ...options
    };

    this.videos = new Map();
    this.init();
  }

  init() {
    if (document.readyState === 'complete') {
      this.startMonitoring();
    } else {
      window.addEventListener('load', () => this.startMonitoring());
    }
  }

  startMonitoring() {
    this.log('🎬 Iniciando monitoramento de vídeos...');
    
    const videoElements = document.querySelectorAll(this.config.videoSelector);
    this.log(`📹 ${videoElements.length} vídeo(s) encontrado(s)`);

    videoElements.forEach((video, index) => {
      this.setupVideo(video, index);
    });

    this.startPeriodicCheck();
  }

  setupVideo(video, index) {
    const videoId = `video-${index}-${Date.now()}`;
    
    this.videos.set(videoId, {
      element: video,
      index: index,
      retries: 0,
      isPlaying: false,
      hasAttemptedPlay: false,
      autoplayPolicy: 'unknown'
    });

    this.attachVideoListeners(video, videoId);
    this.attemptPlay(videoId);
  }

  attachVideoListeners(video, videoId) {
    video.addEventListener('play', () => {
      this.log(`✅ Vídeo ${videoId} iniciou reprodução`, 'success');
      const state = this.videos.get(videoId);
      if (state) {
        state.isPlaying = true;
        state.hasAttemptedPlay = true;
      }
      
      if (this.config.onPlaySuccess) {
        this.config.onPlaySuccess(video, videoId);
      }
    });

    video.addEventListener('pause', () => {
      const state = this.videos.get(videoId);
      if (state) {
        state.isPlaying = false;
      }
      this.log(`⏸️  Vídeo ${videoId} foi pausado`);
    });

    video.addEventListener('error', (error) => {
      this.log(`❌ Erro ao carregar vídeo ${videoId}:`, error, 'error');
    });

    video.addEventListener('canplay', () => {
      this.log(`📥 Vídeo ${videoId} carregou e pode ser reproduzido`);
      
      const state = this.videos.get(videoId);
      if (state && !state.isPlaying && !state.hasAttemptedPlay) {
        this.attemptPlay(videoId);
      }
    });

    video.addEventListener('canplaythrough', () => {
      this.log(`✔️  Vídeo ${videoId} carregou completamente`);
    });
  }

  attemptPlay(videoId) {
    const state = this.videos.get(videoId);
    if (!state) return;

    const { element: video, retries } = state;

    if (!video.paused) {
      this.log(`✅ Vídeo ${videoId} já está reproduzindo`);
      state.isPlaying = true;
      return;
    }

    if (retries >= this.config.maxRetries) {
      this.log(
        `⚠️  Máximo de tentativas (${this.config.maxRetries}) atingido para vídeo ${videoId}`,
        'warning'
      );
      this.handleAutoplayBlocked(videoId);
      return;
    }

    state.retries++;

    this.log(
      `🔄 Tentativa ${state.retries}/${this.config.maxRetries} de reproduzir vídeo ${videoId}`
    );

    const playPromise = video.play();

    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          state.isPlaying = true;
          state.hasAttemptedPlay = true;
          this.log(
            `✅ Vídeo ${videoId} iniciou com sucesso via .play()`,
            'success'
          );
        })
        .catch((error) => {
          this.log(
            `❌ Autoplay bloqueado para vídeo ${videoId}: ${error.name}`,
            'error'
          );

          state.autoplayPolicy = error.name;

          if (error.name === 'NotAllowedError') {
            this.handleAutoplayBlocked(videoId);
          } else {
            setTimeout(() => {
              this.attemptPlay(videoId);
            }, this.config.retryDelay);
          }
        });
    } else {
      setTimeout(() => {
        this.attemptPlay(videoId);
      }, this.config.retryDelay);
    }
  }

  handleAutoplayBlocked(videoId) {
    const state = this.videos.get(videoId);
    if (!state) return;

    this.log(
      `🚫 Autoplay bloqueado para vídeo ${videoId}. Política: ${state.autoplayPolicy}`,
      'warning'
    );

    if (this.config.onAutoplayBlocked) {
      this.config.onAutoplayBlocked(state.element, videoId);
    }

    if (this.config.onPlayFailed) {
      this.config.onPlayFailed(state.element, videoId, state.autoplayPolicy);
    }
  }

  startPeriodicCheck() {
    setInterval(() => {
      this.videos.forEach((state, videoId) => {
        const { element: video, isPlaying } = state;

        if (isPlaying && video.paused) {
          this.log(
            `⚠️  Vídeo ${videoId} foi pausado inesperadamente. Retomando...`
          );
          this.attemptPlay(videoId);
        }

        if (!isPlaying && !state.hasAttemptedPlay && video.readyState >= 2) {
          this.log(
            `🔄 Vídeo ${videoId} ainda não foi reproduzido. Tentando novamente...`
          );
          this.attemptPlay(videoId);
        }
      });
    }, this.config.checkInterval);
  }

  log(message, type = 'info') {
    if (!this.config.debug) return;

    const styles = {
      info: 'color: #0066cc; font-weight: bold;',
      success: 'color: #00aa00; font-weight: bold;',
      warning: 'color: #ff9900; font-weight: bold;',
      error: 'color: #cc0000; font-weight: bold;'
    };

    
  }

  getVideoState(index) {
    for (const [, state] of this.videos) {
      if (state.index === index) {
        return {
          isPlaying: state.isPlaying,
          retries: state.retries,
          autoplayPolicy: state.autoplayPolicy,
          paused: state.element.paused
        };
      }
    }
    return null;
  }

  getAllVideoStates() {
    const states = [];
    this.videos.forEach((state) => {
      states.push({
        index: state.index,
        isPlaying: state.isPlaying,
        retries: state.retries,
        autoplayPolicy: state.autoplayPolicy,
        paused: state.element.paused
      });
    });
    return states;
  }

  destroy() {
    this.videos.clear();
    this.log('🛑 VideoAutoplayManager desativado');
  }
}

// ========================================
// 2. INICIALIZAR AUTOPLAY MANAGER
// ========================================

// Aguardar carregamento da página
window.addEventListener('load', () => {
  // Criar instância do gerenciador com configuração personalizada
  const videoManager = new VideoAutoplayManager({
    videoSelector: 'video', // Seleciona todos os <video> da página
    checkInterval: 500,     // Verificar a cada 500ms
    maxRetries: 5,          // Máximo de 5 tentativas
    retryDelay: 1000,       // Aguardar 1s entre tentativas
    debug: true,            // Mostrar logs no console
    
    
    
    
    // Callback quando autoplay é bloqueado
    onAutoplayBlocked: (video, videoId) => {
      console.warn('⚠️  Autoplay foi bloqueado para:', videoId);
      // Aqui você pode adicionar UI para permitir ao usuário clicar e reproduzir
    },
    
    // Callback quando falha ao reproduzir
    onPlayFailed: (video, videoId, reason) => {
      console.error('❌ Falha ao reproduzir vídeo:', videoId, 'Motivo:', reason);
    }
  });
});

// ========================================
// 3. SEU CÓDIGO ORIGINAL ABAIXO
// ========================================

window.addEventListener("load", () => {
  const video = document.createElement("video");
  const midiaBackground = document.querySelector(".hero .midiaBackground");

  video.src = "assets/img/video-hero.mp4";
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.loop = true;

  video.style.opacity = 0;

  video.addEventListener("canplaythrough", () => {
    video.style.opacity = 1;
  });

  midiaBackground.appendChild(video);

  const videoFooter = document.createElement("video");
  const midiaBackgroundFooter = document.querySelector(
    "footer .midiaBackground",
  );

  videoFooter.src = "assets/img/video-footer.mp4";
  videoFooter.autoplay = true;
  videoFooter.muted = true;
  videoFooter.playsInline = true;
  videoFooter.loop = true;

  videoFooter.style.opacity = 0;

  videoFooter.addEventListener("canplaythrough", () => {
    videoFooter.style.opacity = 1;
  });

  midiaBackgroundFooter.appendChild(videoFooter);
});

// ========================================
// 3. GSAP & PLUGINS REGISTRATION
// ========================================

try {
  gsap.registerPlugin(ScrollTrigger, ScrollSmoother, SplitText);
  console.log("✅ GSAP Plugins registered successfully");
} catch (e) {
  console.error("❌ Error registering GSAP plugins:", e);
}

if (window.innerWidth > 1000) {
  try {
    ScrollSmoother.create({
      smooth: 2,
      effects: true,
    });
  } catch (e) {
    console.error("❌ Error creating ScrollSmoother:", e);
  }
}
const larguraTela = window.innerWidth;
let resizeTimeout;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    const larguraAtual = window.innerWidth;
    const diferenca = Math.abs(larguraAtual - larguraTela);

    if (diferenca > 300) {
      location.reload();
    }
    
    // Update Three.js camera and renderer if they exist
    if (camera && renderizador) {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderizador.setSize(window.innerWidth, window.innerHeight);
    }
  }, 250);
});

const tlTransitionHero = gsap.timeline({
  scrollTrigger: {
    trigger: "main",
    scrub: 1,
    pin: true,
    start: "100% 100%",
    end: "+=2000",
  },
});
tlTransitionHero.from(".transition div", {
  height: "0%",
  duration: 1,
  stagger: 0.08,
});

// TEXTO TRANSICAO HERO
const split2 = new SplitText(".textoAnimado2", {
  types: "lines, words, chars",
  mask: "lines",
});
tlTransitionHero.from(
  split2.chars,
  {
    y: "100%",
    opacity: 0,
    duration: 0.3,
    stagger: 0.03,
  },
  "-=.5",
);

// TITULOS ANIMADOS
const textos = document.querySelectorAll(".textoAnimado");
textos.forEach((texto) => {
  const split = new SplitText(texto, { types: "lines, words, chars" });

  // Cria animação com ScrollTrigger
  gsap.from(split.chars, {
    filter: "blur(20px)",
    opacity: 0,
    duration: 0.3,
    stagger: {
      each: 0.02,
      from: "random",
    },
    scrollTrigger: {
      trigger: texto,
      start: "top 80%",
      toggleActions: "play none restart none",
    },
  });
});


// CÓDIGO THREEJS
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const cena = new THREE.Scene();

// CAMERA
const camera = new THREE.PerspectiveCamera(
  40,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
);
camera.position.z = 4;

// LUZ
const luzAmbiente = new THREE.AmbientLight("white", 1);
const luzDirecional = new THREE.DirectionalLight("white", 2);
luzDirecional.position.set(5, 5, 5);
cena.add(luzAmbiente, luzDirecional);

// RENDERIZADOR
const renderizador = new THREE.WebGLRenderer({ 
  antialias: true, 
  alpha: true,
  powerPreference: "high-performance" 
});
renderizador.setSize(window.innerWidth, window.innerHeight);

renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // Limit pixel ratio for performance
renderizador.outputColorSpace = THREE.SRGBColorSpace;
renderizador.toneMapping = THREE.ACESFilmicToneMapping;
renderizador.toneMappingExposure = 1.2;

const div3d = document.querySelector(".div3d");
div3d.appendChild(renderizador.domElement);

const textureLoader = new THREE.TextureLoader();

textureLoader.load("assets/img/hdri.webp", function (texture) {
  texture.mapping = THREE.EquirectangularReflectionMapping;

  const pmrem = new THREE.PMREMGenerator(renderizador);
  const envMap = pmrem.fromEquirectangular(texture).texture;

  cena.environment = envMap;

  texture.dispose();
  pmrem.dispose();
});

// OBJETO3D
let objeto;
const loader = new GLTFLoader();

loader.load("assets/img/diamond-compressed.glb", (objetoCarregado) => {
  objeto = objetoCarregado.scene;

  // OVERRIDE MATERIAL PARA "CRISTAL"
  objeto.traverse((child) => {
    if (child.isMesh) {
      child.material.color.setHex(0xe0f7ff); // Branco ciano claro
      child.material.emissive.setHex(0x001a33); // Azul profundo suave para emissão
      child.material.metalness = 0.9;
      child.material.roughness = 0.05;
      if (child.material.map) child.material.map = null; // Remove texturas que possam ter amarelo
    }
  });

  objeto.position.z = -12;
  objeto.position.y = 2;

  const tl3d = gsap.timeline({
    scrollTrigger: {
      trigger: ".animations",
      scrub: true,
      pin: true,
      end: "+=2000",
    },
  });

  tl3d.to(objeto.position, {
    x: 0,

    y: 0,
    duration: 1,
  });
  tl3d.to(
    objeto.rotation,
    {
      x: 1.5 * Math.PI,
      duration: 1,
    },
    "<",
  );
  tl3d.to(
    objeto.position,
    {
      duration: 0.2,
      z: 3.2,
    },
    "-=.1",
  );

  tl3d.from("footer", {
    opacity: 0,
    duration: 0.1,
  });
  tl3d.from("footer", {
    
    duration: 0.1,
  });

  cena.add(objeto);
});

// Configuração centralizada
const config = {
  stagger: { each: 0.3, from: "random" },
  duration: 1,
  blur: "20px",
  pauseEntre: 2,
};

// Selecionar todos os h2 dentro de .div3d
const h2s = document.querySelectorAll(".div3d h2");

// Criar array com SplitText de cada h2
const splits = Array.from(h2s).map(
  (h2) => new SplitText(h2, { type: "chars" }),
);

// Criar timeline
const tlTextos3d = gsap.timeline({
  scrollTrigger: {
    scrub: 2,
    trigger: ".animations",
    start: "0% 50%",
    end: "+=2000",
  },
});

// Loop através de cada split
splits.forEach((split) => {
  // Aparecer
  tlTextos3d.from(split.chars, {
    opacity: 0,
    filter: `blur(${config.blur})`,
    duration: config.duration,
    stagger: config.stagger,
  });

  // Pausa
  tlTextos3d.to({}, { duration: config.pauseEntre });

  // Desaparecer
  tlTextos3d.to(split.chars, {
    opacity: 0,
    filter: `blur(${config.blur})`,
    duration: config.duration,
    stagger: config.stagger,
  });
});

let isVisible = false;
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    isVisible = entry.isIntersecting;
    if (isVisible) animar();
  });
}, { threshold: 0.1 });

if (div3d) observer.observe(div3d);

function animar() {
  if (!isVisible) return;

  if (objeto) {
    objeto.rotation.y += 0.005;
  }

  renderizador.render(cena, camera);
  requestAnimationFrame(animar);
}

//PRELOADER
const preloaderText = document.querySelector(".preloader-text");
const preloader = document.getElementById("preloader");
let count = 0;

// Simula atualização do progresso enquanto a página carrega
const interval = setInterval(() => {
  if (document.readyState === "complete") count = 100;
  else count += Math.random() * 5; // Incremento variável para dar efeito natural

  if (count >= 100) count = 100;

  preloaderText.textContent = `${Math.floor(count)}%`;

  if (count === 100) {
    clearInterval(interval);
    gsap.to(preloader, {
      opacity: 0,
      duration: 0.5,
      onComplete: () => preloader.remove(),
    });
  }
}, 50);
