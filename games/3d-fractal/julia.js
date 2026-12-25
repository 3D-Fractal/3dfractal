import * as T from './vendor/three.module.min.js';

// WebGL 2 always owns the canvas. When a WebGPU adapter is available, compute
// a seamless Julia orbit-trap texture once, off the draw loop. Only the finished
// field is copied back. The GPU device can then be released.
export async function juliaTexture() {
  if (!navigator.gpu) return null;
  let device;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return null;
    device = await adapter.requestDevice();
    const side = 512,
      size = side * side * 4;
    const out = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const result = device.createBuffer({
      size,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
    const module = device.createShaderModule({
      code: `
      @group(0) @binding(0) var<storage,read_write> intensity: array<f32>;
      @compute @workgroup_size(8,8)
      fn main(@builtin(global_invocation_id) id: vec3u) {
        var z = (vec2f(id.xy) + .5) / 512. * 3.2 - 1.6;
        var nearest = 1.;
        for(var i = 0; i < 42; i++) {
          if(dot(z,z)>6.){ break; }
          nearest = min(nearest, abs(length(z)-.65));
          z = vec2f(z.x*z.x-z.y*z.y, 2.*z.x*z.y) + vec2f(-.745,.113);
        }
        intensity[id.y*512u+id.x] = exp(-32.*nearest);
      }
    `,
    });
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint: 'main' },
    });
    const bindings = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: out } }],
    });
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindings);
    pass.dispatchWorkgroups(side / 8, side / 8);
    pass.end();
    encoder.copyBufferToBuffer(out, 0, result, 0, size);
    device.queue.submit([encoder.finish()]);
    await result.mapAsync(GPUMapMode.READ);
    const map = Uint8Array.from(new Float32Array(result.getMappedRange()), (v) => Math.round(v * 255));
    result.unmap();
    const texture = new T.DataTexture(map, side, side, T.RedFormat);
    texture.minFilter = T.LinearMipMapLinearFilter;
    texture.magFilter = T.LinearFilter;
    texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
    texture.generateMipmaps = texture.needsUpdate = true;
    return texture;
  } catch {
    // The fractal geometry and the GLSL rendering path remain available.
    return null;
  } finally {
    device?.destroy();
  }
}
