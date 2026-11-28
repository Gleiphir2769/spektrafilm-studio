import { engineText, switchLanguage, text, translatePage } from "./language.js";
import { createViewer } from "./viewer.js";
const el = (id) => document.getElementById(id);
const state = {
  id: null,
  name: "",
  preview: null,
  original: null,
  controller: null,
  timer: null,
  version: 0,
  profiles: {},
};
const viewer = createViewer(openFile);
const comparison = el("comparison");
let originalRequest;
let comparisonFullscreen = false;
let busyTimer;
let statusText = () => text("ready");
let elapsedSeconds = 0;

function status(describe) {
  statusText = describe;
  el("status").textContent = describe();
}
function showError(error) {
  const message = error.message.trim();
  status(() => {
    if (error instanceof SyntaxError) return text("invalidJSON");
    const translated = engineText(message);
    if (translated !== message || document.documentElement.lang === "en") return translated;
    return text("error") + " · " + message;
  });
}
function updateHelp() {
  for (const id of ["film", "paper", "preview", "engine", "format"]) {
    const choice = el(id).value;
    let help;
    if (id === "film" || id === "paper") {
      help = [text(id + "Help"), text(choice)].filter(Boolean).join(" ");
      if (id === "paper" && el("direct").checked) help = text("skipPaper");
    } else {
      help = text(id + "." + choice);
    }
    el(id + "-help").textContent = help;
  }
}
function showLanguage() {
  if (!state.name) el("filename").textContent = text("preview");
  el("elapsed").textContent = elapsedSeconds + " " + text("seconds");
  updateHelp();
  status(statusText);
}
translatePage();
showLanguage();
el("language").onclick = () => {
  switchLanguage();
  showLanguage();
};
async function api(path, options = {}) {
  const response = await fetch("/api/" + path, options);
  if (!response.ok) throw new Error(await response.text());
  return response;
}
function merge(target, source) {
  for (const [k, v] of Object.entries(source)) {
    if (["__proto__", "prototype", "constructor"].includes(k))
      throw new Error("Invalid parameter field");
    if (v && typeof v === "object" && !Array.isArray(v))
      target[k] = merge(target[k] || {}, v);
    else target[k] = v;
  }
  return target;
}
function params() {
  const base = {
    camera: {
      exposure_compensation_ev: Number(el("ev").value),
      auto_exposure: el("auto").checked,
    },
    film_render: {
      grain: { active: el("grain").checked },
      halation: { active: el("halation").checked },
      dir_couplers: { active: el("dir").checked },
    },
    print_render: { glare: { active: el("glare").checked } },
  };
  const extra = JSON.parse(el("params").value.trim() || "{}");
  if (!extra || Array.isArray(extra) || typeof extra !== "object")
    throw new Error("Runtime parameters must be a JSON object.");
  return merge(base, extra);
}
function endBusy() {
  clearInterval(busyTimer);
  el("busy").hidden = true;
  el("cancel").hidden = true;
}
function stop() {
  endBusy();
  clearTimeout(state.timer);
  state.controller?.abort();
  state.controller = null;
  state.version++;
  el("cancel").hidden = true;
}
function start(label) {
  stop();
  state.controller = new AbortController();
  el("cancel").hidden = false;
  el("busy").hidden = false;
  const began = performance.now();
  status(label);
  elapsedSeconds = 0;
  el("elapsed").textContent = "0 " + text("seconds");
  busyTimer = setInterval(() => {
    elapsedSeconds = Math.floor((performance.now() - began) / 1000);
    el("elapsed").textContent = elapsedSeconds + " " + text("seconds");
  }, 500);
  return { version: state.version, signal: state.controller.signal };
}
function save(url, ext) {
  const a = document.createElement("a");
  a.href = url;
  a.download =
    state.name.replace(/\.[^.]+$/, "") + "-" + el("film").value + "." + ext;
  a.click();
}
async function render(preview) {
  if (!state.id) return;
  const title = () => text(preview ? "preview" : "exporting");
  const { signal, version } = start(() => title() + " · " + text("preparing") + "…");
  const job = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  let pollTimer,
    transferring = false;
  const poll = async () => {
    try {
      const res = await api("progress?job=" + job, { signal });
      const stage = await res.text();
      if (stage && state.version === version && !transferring)
        status(() => title() + " · " + engineText(stage) + "…");
    } catch {
      /* The render request remains authoritative. */
    }
    if (!signal.aborted && !transferring && state.version === version)
      pollTimer = setTimeout(poll, 450);
  };
  const startTime = performance.now();
  pollTimer = setTimeout(poll, 300);
  try {
    const format = preview ? "png" : el("format").value;
    const q = {
      Job: job,
      Image: state.id,
      Film: el("film").value,
      Paper: el("paper").value,
      ScanFilm: el("direct").checked,
      Mode: preview ? "preview" : "export",
      Backend: el(preview ? "preview" : "engine").value,
      Format: format,
      Params: params(),
    };
    const res = await api("render", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(q),
    });
    transferring = true;
    if (state.version === version) status(() => title() + " · " + text("receiving") + "…");
    const blob = await res.blob();
    if (version !== state.version) return;
    const url = URL.createObjectURL(blob);
    if (preview) {
      if (state.preview) URL.revokeObjectURL(state.preview);
      state.preview = url;
      el("photo").src = url;
      el("photo").hidden = false;
      el("empty").hidden = true;
      el("save").disabled = false;
      el("compare").disabled = false;
      if (comparison.open) el("afterPhoto").src = url;
    } else {
      save(url, format);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    const seconds = ((performance.now() - startTime) / 1000).toFixed(2);
    const backend = res.headers.get("X-Render-Backend");
    status(() => (backend || text("render")) + " · " + seconds + " " + text("seconds"));
  } catch (e) {
    if (!signal.aborted) showError(e);
  } finally {
    transferring = true;
    clearTimeout(pollTimer);
    if (version === state.version) endBusy();
  }
}
async function openFile(file) {
  if (!file) return;
  const { signal, version } = start(() => text("uploading"));
  state.id = null;
  state.name = file.name;
  if (state.preview) URL.revokeObjectURL(state.preview);
  if (state.original) URL.revokeObjectURL(state.original);
  state.original = null;
  state.preview = null;
  el("filename").textContent = file.name;
  el("photo").hidden = true;
  el("empty").hidden = false;
  viewer.reset();
  el("compare").disabled = el("export").disabled = el("save").disabled = true;
  try {
    const ext = file.name.split(".").pop().toLowerCase();
    const res = await api("upload?ext=" + encodeURIComponent(ext), {
      method: "POST",
      body: file,
      signal,
    });
    const id = await res.text();
    if (version !== state.version) return;
    state.id = id;
    el("export").disabled = false;
    await render(true);
  } catch (e) {
    if (!signal.aborted) {
      showError(e);
      endBusy();
    }
  }
}
function refresh() {
  el("evText").value = el("ev").value + " EV";
  el("paper").disabled = el("direct").checked;
  if (!state.id) return;
  stop();
  state.timer = setTimeout(() => render(true), 280);
}
function pairPaper() {
  const paired = state.profiles[el("film").value]?.Target;
  if (paired) el("paper").value = paired;
}
try {
  state.profiles = await (await api("profiles")).json();
  for (const [id, p] of Object.entries(state.profiles).sort((a, b) =>
    a[1].Name.localeCompare(b[1].Name),
  )) {
    el(p.Stage === "filming" ? "film" : "paper").add(
      new Option(p.Name || id, id),
    );
  }
  if (state.profiles.kodak_portra_400) el("film").value = "kodak_portra_400";
  pairPaper();
  updateHelp();
} catch (e) {
  showError(e);
}
el("film").addEventListener("change", pairPaper);
document.querySelector("aside").addEventListener("change", updateHelp);
document.querySelector("aside").addEventListener("input", (e) => {
  if (!["format", "engine", "film"].includes(e.target.id)) refresh();
});
el("film").addEventListener("change", refresh);
el("file").onchange = (e) => {
  openFile(e.target.files[0]);
  e.target.value = "";
};
el("export").onclick = () => render(false);
el("save").onclick = () => save(state.preview, "png");
el("compare").onclick = async () => {
  el("afterPhoto").src = state.preview;
  el("beforePhoto").hidden = !state.original;
  el("beforeStatus").hidden = Boolean(state.original);
  if (state.original) {
    el("beforePhoto").src = state.original;
  } else {
    el("beforeStatus").textContent = text("loadingBefore");
  }
  comparison.showModal();
  // The dialog also fills the viewport in Safari when element fullscreen is unavailable.
  if (document.fullscreenEnabled) comparison.requestFullscreen().catch(() => {});
  if (state.original) return;
  const controller = new AbortController();
  originalRequest = controller;
  try {
    const response = await api("render", {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ Image: state.id, Mode: "original" }),
    });
    const blob = await response.blob();
    if (controller.signal.aborted) return;
    state.original = URL.createObjectURL(blob);
    el("beforePhoto").src = state.original;
    el("beforePhoto").hidden = false;
    el("beforeStatus").hidden = true;
  } catch (error) {
    if (!controller.signal.aborted)
      el("beforeStatus").textContent = text("error") + " · " + engineText(error.message.trim());
  }
};
el("closeCompare").onclick = () => comparison.close();
comparison.addEventListener("close", () => {
  if (comparison.open) return;
  originalRequest?.abort();
  if (document.fullscreenElement === comparison) document.exitFullscreen().catch(() => {});
});
document.addEventListener("fullscreenchange", () => {
  const isFullscreen = document.fullscreenElement === comparison;
  if (comparisonFullscreen && !isFullscreen && comparison.open) comparison.close();
  comparisonFullscreen = isFullscreen;
});
el("cancel").onclick = () => {
  stop();
  status(() => text("cancelled"));
};
