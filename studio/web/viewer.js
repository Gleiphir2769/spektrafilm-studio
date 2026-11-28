// View state is local to the canvas. Only external file drops call openFile.
export function createViewer(openFile) {
  const canvas = document.getElementById("canvas");
  const photo = document.getElementById("photo");
  const tools = document.getElementById("viewTools");
  const label = document.getElementById("scale");
  let fitting = true,
    scale = 1,
    x = 0,
    y = 0,
    drag = null;
  const ready = () => !photo.hidden && photo.naturalWidth > 0;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function draw() {
    if (!ready()) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (fitting)
      scale = Math.min(1, w / photo.naturalWidth, h / photo.naturalHeight);
    const width = scale * photo.naturalWidth,
      height = scale * photo.naturalHeight;
    const maxX = Math.max(0, (width - w) / 2),
      maxY = Math.max(0, (height - h) / 2);
    x = clamp(x, -maxX, maxX);
    y = clamp(y, -maxY, maxY);
    photo.style.width = width + "px";
    photo.style.height = height + "px";
    photo.style.transform =
      "translate(" +
      ((w - width) / 2 + x) +
      "px," +
      ((h - height) / 2 + y) +
      "px)";
    canvas.classList.toggle("pannable", maxX > 0 || maxY > 0);
    label.textContent = Math.round(scale * 100) + "%";
    tools.disabled = false;
  }
  function zoom(target, ax = 0, ay = 0) {
    if (!ready()) return;
    const lower = Math.min(
      0.125,
      canvas.clientWidth / photo.naturalWidth,
      canvas.clientHeight / photo.naturalHeight,
    );
    const next = clamp(target, lower, 16);
    x = ax - ((ax - x) * next) / scale;
    y = ay - ((ay - y) * next) / scale;
    fitting = false;
    scale = next;
    draw();
  }
  function fit() {
    fitting = true;
    x = y = 0;
    draw();
  }
  function endDrag() {
    const id = drag?.id;
    drag = null;
    canvas.classList.remove("panning");
    if (id != null && canvas.hasPointerCapture(id))
      canvas.releasePointerCapture(id);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!ready() || drag || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x, y };
    canvas.setPointerCapture(e.pointerId);
    if (canvas.classList.contains("pannable")) canvas.classList.add("panning");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (drag?.id !== e.pointerId) return;
    x = drag.x + e.clientX - drag.sx;
    y = drag.y + e.clientY - drag.sy;
    draw();
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(event, (e) => {
      if (drag?.id === e.pointerId) endDrag();
    });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!ready()) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const dy =
        e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? r.height : 1);
      zoom(
        scale * Math.exp(-clamp(dy, -500, 500) * 0.002),
        e.clientX - r.left - r.width / 2,
        e.clientY - r.top - r.height / 2,
      );
    },
    { passive: false },
  );
  canvas.addEventListener("dblclick", fit);
  canvas.addEventListener("keydown", (e) => {
    if (!ready()) return;
    switch (e.key) {
      case "+":
      case "=":
        zoom(scale * 1.4);
        break;
      case "-":
        zoom(scale / 1.4);
        break;
      case "0":
        fit();
        break;
      case "ArrowLeft":
        x += 48;
        draw();
        break;
      case "ArrowRight":
        x -= 48;
        draw();
        break;
      case "ArrowUp":
        y += 48;
        draw();
        break;
      case "ArrowDown":
        y -= 48;
        draw();
        break;
      default:
        return;
    }
    e.preventDefault();
  });
  document.getElementById("fit").onclick = fit;
  document.getElementById("actual").onclick = () => zoom(1);
  document.getElementById("larger").onclick = () => zoom(scale * 1.4);
  document.getElementById("smaller").onclick = () => zoom(scale / 1.4);
  canvas.addEventListener("dragstart", (e) => e.preventDefault());
  function externalFiles(dt) {
    return (
      dt &&
      Array.from(dt.types).includes("Files") &&
      !Array.from(dt.types).includes("text/html")
    );
  }
  canvas.addEventListener("dragover", (e) => {
    e.preventDefault();
    const accepted = externalFiles(e.dataTransfer);
    e.dataTransfer.dropEffect = accepted ? "copy" : "none";
    canvas.classList.toggle("drag", accepted);
  });
  canvas.addEventListener("dragleave", () => canvas.classList.remove("drag"));
  canvas.addEventListener("drop", (e) => {
    e.preventDefault();
    canvas.classList.remove("drag");
    if (externalFiles(e.dataTransfer)) openFile(e.dataTransfer.files[0]);
  });
  new ResizeObserver(draw).observe(canvas);
  photo.addEventListener("load", draw);
  return {
    reset() {
      endDrag();
      fitting = true;
      x = y = 0;
      tools.disabled = true;
      label.textContent = "—";
      canvas.classList.remove("pannable");
    },
  };
}
