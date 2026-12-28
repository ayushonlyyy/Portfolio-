// Minimal GLB reader for the NASA Voyager model (static, uncompressed, embedded textures).
export async function loadGLB(T, url, keep) {
  const res = await fetch(url); if (!res.ok) throw new Error('model ' + res.status);
  const d = await res.arrayBuffer(), n = new DataView(d).getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 20, n))), bin = 28 + n;
  const view = i => { const v = j.bufferViews[i]; return d.slice(bin + (v.byteOffset || 0), bin + (v.byteOffset || 0) + v.byteLength); };
  const Arr = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  const attr = i => { const a = j.accessors[i], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], A = Arr[a.componentType], step = j.bufferViews[a.bufferView].byteStride || 0;
    const raw = view(a.bufferView), off = a.byteOffset || 0, bytes = size * A.BYTES_PER_ELEMENT;
    if (!step || step === bytes) return new T.BufferAttribute(new A(raw, off, a.count * size), size, a.normalized);
    const out = new Uint8Array(a.count * bytes); for (let k = 0; k < a.count; k++) out.set(new Uint8Array(raw, off + k * step, bytes), k * bytes);
    return new T.BufferAttribute(new A(out.buffer), size, a.normalized); };
  const textures = await Promise.all((j.textures || []).map(async t => { const im = j.images[t.source];
    const tex = keep(new T.Texture(await createImageBitmap(new Blob([view(im.bufferView)], { type: im.mimeType }))));
    tex.flipY = false; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.needsUpdate = true; return tex; }));
  const map = (info, srgb) => { if (!info) return null; const t = textures[info.index]; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const mats = (j.materials || []).map(m => { const p = m.pbrMetallicRoughness || {}, mr = map(p.metallicRoughnessTexture);
    const out = keep(new T.MeshStandardMaterial({ map: map(p.baseColorTexture, true), normalMap: map(m.normalTexture), metalnessMap: mr, roughnessMap: mr,
      metalness: Math.min(p.metallicFactor ?? 1, .5), roughness: p.roughnessFactor ?? 1, side: T.DoubleSide, emissive: 0x555555 }));
    out.emissiveMap = out.map; if (out.map) out.map.anisotropy = 8; else out.emissive.setScalar(.03);
    if (p.baseColorFactor) out.color.setRGB(...p.baseColorFactor.slice(0, 3)); return out; });
  const node = i => { const s = j.nodes[i], o = new T.Group();
    if (s.matrix) new T.Matrix4().fromArray(s.matrix).decompose(o.position, o.quaternion, o.scale);
    else { if (s.translation) o.position.fromArray(s.translation); if (s.rotation) o.quaternion.fromArray(s.rotation); if (s.scale) o.scale.fromArray(s.scale); }
    for (const p of j.meshes[s.mesh]?.primitives || []) { const g = keep(new T.BufferGeometry());
      for (const [a, name] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['TEXCOORD_0', 'uv']]) if (a in p.attributes) g.setAttribute(name, attr(p.attributes[a]));
      if (p.indices != null) g.setIndex(attr(p.indices));
      o.add(new T.Mesh(g, mats[p.material])); }
    (s.children || []).forEach(c => o.add(node(c))); return o; };
  const root = new T.Group(); j.scenes[j.scene || 0].nodes.forEach(i => root.add(node(i))); return root;
}
