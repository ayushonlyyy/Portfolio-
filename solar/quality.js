// HD or Lite. Chosen from what the device reports it can do; the visitor can override it.
const KEY = 'solar-quality';
export const saved = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } };
export const save = v => { try { localStorage.setItem(KEY, v); } catch {} };

export function detect() {
  let gpu = '', maxTexture = 0;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) {
      const d = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {}
  const phone = matchMedia('(pointer:coarse)').matches;
  const weak = (maxTexture && maxTexture < 8192) || (navigator.deviceMemory || 8) <= 4 ||
    (phone && (navigator.hardwareConcurrency || 8) <= 4) ||
    /Mali-(4|T|G31|G5[12]\b)|Adreno \(TM\) ([345]\d\d|6[01]\d)|PowerVR/i.test(gpu);
  return { auto: weak ? 'lite' : 'hd', phone };
}

export function choose() {
  const choice = saved(), d = detect();
  return { choice, tier: choice === 'auto' ? d.auto : choice, ...d };
}
