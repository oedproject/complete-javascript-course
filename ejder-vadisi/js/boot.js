// Ejder Vadisi · açılış: Three.js modüllerini yükler, sonra oyun betiklerini sırayla çalıştırır.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Tree, TreePreset } from '../vendor/ez-tree.es.js';

window.THREE = Object.assign({}, T, { GLTFLoader, RGBELoader, SkeletonUtils, mergeVertices, Sky, Water, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, Tree, TreePreset });

const files = ['js/data.js', 'js/audio.js', 'js/world.js', 'js/game.js'];
(async () => {
  for (const f of files) {
    await new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = f; s.onload = ok; s.onerror = () => fail(new Error(f));
      document.body.appendChild(s);
    });
  }
})().catch(e => {
  console.error(e);
  const b = document.getElementById('contBox');
  if (b) b.innerHTML = '<p class="res-bad">Oyun dosyaları yüklenemedi. Sayfayı yenile.</p>';
});
