export function pointerToCanvasUV(e, canvas) {
  if (!e || !canvas) return null;
  var rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  var clientX = typeof e.clientX === 'number' ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : null);
  var clientY = typeof e.clientY === 'number' ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : null);
  if (clientX === null || clientY === null) return null;
  return {
    x: (clientX - rect.left) / rect.width,
    y: (clientY - rect.top) / rect.height
  };
}
