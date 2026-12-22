// Shared ABI for the browser worker and the parity tests.
export async function loadEngine(bytes) {
  // The WASI C++ runtime links stdio even though the solver never opens a file.
  // Advertise no descriptors (WASI EBADF). No filesystem access is required.
  const badFd = () => 8;
  const { instance } = await WebAssembly.instantiate(bytes, {
    wasi_snapshot_preview1: { fd_write: badFd, fd_close: badFd, fd_seek: badFd },
  });
  const core = instance.exports;
  core._initialize();
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  return ({ height, targets, stacks }, method, flags = 3, budget = 30000, from = 0, to = 0) => {
    const layout = stacks.map(x => x || '-').join(',');
    if (!/^[A-Z]{1,26}$/.test(targets) || !/^[A-Z,-]{1,80}$/.test(layout)) return {status:'invalid'};
    const mem = new Uint8Array(core.memory.buffer, core.input_ptr(), 128);
    mem.fill(0);
    mem.set(encoder.encode(targets));
    mem.set(encoder.encode(layout), 32);
    const start = core.run(height, method, flags, budget, from, to);
    const data = new Uint8Array(core.memory.buffer);
    return JSON.parse(decoder.decode(data.subarray(start, data.indexOf(0, start))));
  };
}