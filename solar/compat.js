// Capability test. Decides from what the browser can actually do, never from the device name.
export const MINIMUM = [
  'WebGL 2 with hardware graphics acceleration',
  'Textures of at least 8192 × 8192 pixels',
  'At least 16 texture units and high-precision fragment shaders',
  'At least 4 GB of memory, where the browser reports it',
];
export const SUGGESTED = 'A computer, tablet or phone from about 2019 or newer with up-to-date Chrome, Edge, Firefox or Safari 16.4+, and “hardware acceleration” switched on in the browser settings.';

export function checkDevice(tier = 'hd') {
  const needTexture = tier === 'lite' ? 4096 : 8192, needMemory = tier === 'lite' ? 2 : 4;
  const issues = [], info = {};
  if (!window.WebAssembly || !window.createImageBitmap || !window.fetch || !window.ReadableStream)
    issues.push('This browser is missing modern loading features (ImageBitmap or streaming fetch).');
  const probe = opts => { try { return document.createElement('canvas').getContext('webgl2', opts); } catch { return null; } };
  let gl = probe({ failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' });
  if (!gl) {
    gl = probe({});
    issues.push(gl ? 'WebGL 2 only runs in slow software mode: hardware acceleration is off, blocked or unavailable.'
      : 'WebGL 2 is not available in this browser.');
  }
  if (gl && !issues.some(t => t.includes('software'))) {
    // some browsers hand out a CPU renderer without flagging it
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    info.renderer = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(info.renderer))
      issues.push(`Graphics are being drawn in software (${info.renderer}): hardware acceleration is off or unavailable.`);
  }
  if (gl) {
    info.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    info.textureUnits = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (info.maxTexture < needTexture) issues.push(`Largest supported texture is ${info.maxTexture} px; ${needTexture} px is required.`);
    if (info.textureUnits < 16) issues.push(`Only ${info.textureUnits} texture units; 16 are required.`);
    if (!hp || hp.precision < 23) issues.push('High-precision fragment shaders are not supported.');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  if (navigator.deviceMemory) {
    info.memory = navigator.deviceMemory;
    if (info.memory < needMemory) issues.push(`The browser reports about ${info.memory} GB of memory; ${needMemory} GB is required.`);
  }
  return { ok: !issues.length, issues, info };
}
