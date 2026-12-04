import * as THREE from "three";

// Atlas baking happens once. Per-frame work is a single typed-buffer upload per batch.
export function createAtlas(images) {
  const columns = 8,
    tileSize = 128;
  const rows = Math.ceil(images.length / columns);
  const canvas = document.createElement("canvas");
  canvas.width = columns * tileSize;
  canvas.height = rows * tileSize;
  const context = canvas.getContext("2d");
  images.forEach((image, index) =>
    context.drawImage(
      image,
      (index % columns) * tileSize,
      Math.floor(index / columns) * tileSize,
      tileSize,
      tileSize,
    ),
  );
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return { texture, columns, rows };
}

export class PointBatch {
  constructor(capacity, atlas, additive = false) {
    this.count = 0;
    this.positions = new Float32Array(capacity * 3);
    this.styles = new Float32Array(capacity * 4);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.positions, 3).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    this.geometry.setAttribute(
      "style",
      new THREE.BufferAttribute(this.styles, 4).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        atlas: { value: atlas.texture },
        grid: { value: new THREE.Vector2(atlas.columns, atlas.rows) },
        pixelRatio: { value: 1 },
      },
      vertexShader: `attribute vec4 style; uniform float pixelRatio; varying float opacity; varying float tile; varying float grain;
        void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=max(0.1,style.x*pixelRatio);opacity=style.y;tile=style.z;grain=style.w;}`,
      fragmentShader: `uniform sampler2D atlas; uniform vec2 grid; varying float opacity; varying float tile; varying float grain;
        void main(){vec2 local=vec2(gl_PointCoord.x,1.-gl_PointCoord.y);vec2 cell=vec2(mod(tile,grid.x),grid.y-1.-floor(tile/grid.x));
          vec4 ink=texture2D(atlas,(cell+local)/grid); if(grain>.5){ink=texture2D(atlas,(cell+vec2(.5))/grid);ink.a=1.;}
          gl_FragColor=vec4(ink.rgb,ink.a*opacity);if(gl_FragColor.a<.003)discard;}`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
    });
    this.object = new THREE.Points(this.geometry, this.material);
    this.object.frustumCulled = false;
  }
  reset() {
    this.count = 0;
  }
  add(x, y, z, size, alpha, tile = 0, grain = 0) {
    if (this.count >= this.styles.length / 4) return;
    const p = this.count * 3,
      s = this.count * 4;
    this.positions[p] = x;
    this.positions[p + 1] = y;
    this.positions[p + 2] = z;
    this.styles[s] = size;
    this.styles[s + 1] = alpha;
    this.styles[s + 2] = tile;
    this.styles[s + 3] = grain;
    this.count++;
  }
  commit(pixelRatio) {
    this.geometry.setDrawRange(0, this.count);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.style.needsUpdate = true;
    this.material.uniforms.pixelRatio.value = pixelRatio;
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
