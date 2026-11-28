const messages = {
  compare: ["Before / After", "效果对比"],
  closeCompare: ["Close comparison", "关闭对比"],
  before: ["Before", "应用效果前"],
  after: ["After", "应用效果后"],
  loadingBefore: ["Loading original preview…", "正在加载原图预览…"],
  "language": ["简体中文","English"],
  "languageHint": ["Switch to Simplified Chinese","切换到英文"],
  "open": ["Open image","打开照片"],
  "preview": ["Preview","预览"],
  "zoom": ["Preview zoom","预览缩放"],
  "smaller": ["Zoom out","缩小"],
  "larger": ["Zoom in","放大"],
  "actual": ["Show preview pixels at 100%","按 100% 查看预览图像素"],
  "fit": ["Fit","适应窗口"],
  "fitHint": ["Fit the whole photo in the preview","完整显示照片"],
  "canvas": ["Preview. Scroll to zoom, drag to pan, double-click to fit.","预览区。滚动可缩放，拖动可查看局部，双击可显示全图。"],
  "empty": ["Open a photograph","打开一张照片"],
  "drop": ["Choose a RAW, TIFF, PNG or JPEG, or drop it here.","选择 RAW、TIFF、PNG 或 JPEG 照片，也可以拖到这里。"],
  "photo": ["Film simulation preview","胶片模拟预览图"],
  "busy": ["Rendering in progress","正在渲染"],
  "save": ["Save preview","保存预览"],
  "saveHint": ["Download the preview as a PNG, up to 1280 pixels on its longest side.","下载 PNG 预览图，长边最多 1280 像素。"],
  "darkroom": ["Darkroom","暗房"],
  "materials": ["Film & print","胶片与印相"],
  "film": ["Film stock","胶片型号"],
  "paper": ["Print paper or film","相纸或拷贝片"],
  "direct": ["Scan film directly","直接扫描胶片"],
  "directHelp": ["Skip the print step to see the film scan. Turn this off to see how the selected paper or print film changes the picture.","跳过印相，直接看胶片扫描的结果。关闭后，可以比较不同相纸或电影拷贝片带来的变化。"],
  "exposure": ["Exposure","曝光"],
  "ev": ["Exposure compensation","曝光补偿"],
  "evHelp": ["Changes the light reaching the simulated film. +1 EV doubles the exposure and −1 EV halves it.","调整模拟胶片接收到的光量。+1 EV 表示曝光量加倍，−1 EV 表示减半。"],
  "auto": ["Auto exposure","自动曝光"],
  "autoHelp": ["Let Studio choose a starting exposure from the photo’s brightness. Use compensation to adjust from there.","根据照片亮度自动选择起始曝光，再用曝光补偿微调。"],
  "effects": ["Film effects","胶片效果"],
  "grain": ["Grain","胶片颗粒"],
  "grainHelp": ["Adds the fine, irregular texture of film. Turn it off for smoother areas such as skies and skin.","加入胶片特有的细小颗粒。关闭后，天空、皮肤等平滑区域会更干净。"],
  "halation": ["Halation","高光光晕"],
  "halationHelp": ["Lets light spread around very bright edges. Look at a lamp or a bright window against a dark background.","让强光向周围散开。观察暗背景里的路灯或明亮窗框，最容易看出差异。"],
  "dir": ["DIR couplers","显影抑制（DIR）"],
  "dirHelp": ["Simulates how developing one area affects nearby film layers. Compare color boundaries and fine edges to see the change in contrast.","模拟显影时相邻区域和色层之间的影响。可以观察颜色交界处和细小边缘的对比变化。"],
  "glare": ["Print glare","印相反光"],
  "glareHelp": ["Adds light scattered by the print, which can lift deep shadows and soften contrast. Inspect the darkest parts of the print.","模拟印相表面的散射光。对比画面最暗处，黑色可能变浅，反差也会减弱。"],
  "advanced": ["Advanced parameters","高级参数"],
  "params": ["Custom settings (JSON)","自定义参数（JSON）"],
  "paramsHelp": ["Leave this blank to use the controls above. A JSON object overrides the matching settings for preview and export.","初次使用可以留空。填写 JSON 对象会覆盖对应设置，并同时影响预览和导出。"],
  "render": ["Render","渲染"],
  "previewEngine": ["Preview engine","预览引擎"],
  "exportEngine": ["Export engine","导出引擎"],
  "format": ["Export format","导出格式"],
  "cudaPreview": ["NVIDIA CUDA · FP32","NVIDIA CUDA · 单精度"],
  "wgpu": ["GPU · wgpu (FP32)","通用显卡 · wgpu（单精度）"],
  "cpuPreview": ["CPU · FP32","CPU · 单精度"],
  "cudaExport": ["NVIDIA CUDA · FP64","NVIDIA CUDA · 双精度"],
  "cpuExport": ["CPU · reference FP64","CPU · 参考双精度"],
  "jpg": ["JPEG · 8-bit","JPEG · 8 位"],
  "tiff": ["TIFF · 16-bit","TIFF · 16 位"],
  "png": ["PNG · 8-bit","PNG · 8 位"],
  "export": ["Export full resolution","导出原尺寸照片"],
  "exportHint": ["Render the original image at full size and download it in the selected format.","用原图尺寸重新渲染，并按所选格式下载。"],
  "cancel": ["Cancel","取消"],
  "preview.cuda": ["Uses the server’s NVIDIA GPU for a quick preview while adjusting settings.","使用服务器上的 NVIDIA 显卡快速生成预览，方便边调边看。"],
  "preview.wgpu": ["Uses a compatible GPU through wgpu. Try this if the server has a supported graphics card but cannot use CUDA.","通过 wgpu 使用兼容显卡。服务器有可用显卡但无法使用 CUDA 时，可以试试这一项。"],
  "preview.cpu": ["Uses the server’s processor. Works without a GPU and may take longer.","使用服务器的 CPU，无需显卡，生成预览可能较慢。"],
  "engine.cuda": ["Uses an NVIDIA GPU for supported steps of the high-precision render. Output size is the same as with CPU export.","全尺寸高精度渲染中，支持加速的步骤交给 NVIDIA 显卡。导出尺寸与 CPU 模式相同。"],
  "engine.cpu": ["Runs the high-precision reference calculation on the CPU. Useful for comparing results or exporting without a GPU.","在 CPU 上执行高精度参考计算，适合对照结果，也适用于没有显卡的服务器。"],
  "format.jpg": ["A compact photo for sharing. JPEG compresses fine detail to keep the file small.","适合发给朋友或上传社交平台。JPEG 通过有损压缩减小文件，细节会有少量损失。"],
  "format.png": ["Keeps the rendered 8-bit pixels exactly. Useful for lossless sharing when file size matters less.","无损保存渲染后的 8 位像素，适合希望保留细节、对文件大小要求不高的场景。"],
  "format.tiff": ["Keeps more tonal steps per channel. Choose this larger file for further editing, especially in skies and shadows.","每个颜色通道保留更多明暗层次。适合继续调色，尤其是天空渐变和阴影，文件也会更大。"],
  "filmHelp": ["Sets how film records light and color.","决定胶片怎样记录光线和颜色。"],
  "paperHelp": ["Sets how the simulated print reproduces the film image.","决定胶片上的影像在印相时如何呈现。"],
  "skipPaper": ["Direct scanning is on, so this material is skipped.","已开启直接扫描，本次不使用印相材料。"],
  "ready": ["Ready","就绪"],
  "uploading": ["Uploading photograph…","正在上传照片…"],
  "exporting": ["Full-resolution export","全尺寸导出"],
  "preparing": ["Preparing","准备中"],
  "receiving": ["Receiving image","正在接收图像"],
  "cancelled": ["Cancelled","已取消"],
  "seconds": ["s","秒"],
  "error": ["Could not complete this step","操作未完成"],
  "invalidJSON": ["Enter valid JSON in Advanced parameters.","请在高级参数中输入有效的 JSON。"],
  "fujifilm_c200": ["A daylight color negative film paired here with Fujifilm Crystal Archive paper.","日光型彩色负片，默认搭配富士 Crystal Archive 相纸。"],
  "fujifilm_pro_400h": ["A daylight color negative film with strong suppression of halos in this profile.","日光型彩色负片。此配置会较强地抑制高光边缘的光晕。"],
  "fujifilm_xtra_400": ["A daylight color negative film. Its profile lets bright edges bloom more readily than Pro 400H.","日光型彩色负片。与 Pro 400H 相比，此配置对高光光晕的抑制较弱。"],
  "kodak_gold_200": ["A daylight color negative film paired with Portra Endura paper. Try this default pair as a starting point.","日光型彩色负片。可从默认搭配的 Portra Endura 相纸开始，再换相纸比较。"],
  "kodak_ektar_100": ["A daylight color negative film. Try comparing it with Gold 200 on the same paper to isolate the film’s effect.","日光型彩色负片。可以固定相纸，与 Gold 200 对比，单独观察胶片带来的变化。"],
  "kodak_ultramax_400": ["A daylight color negative film with a weak anti-halation layer in this profile. Compare bright edges with halation on and off.","日光型彩色负片，此配置的防光晕作用较弱。可开关高光光晕，比较强光边缘的变化。"],
  "kodak_portra_160": ["The ISO 160 version of Portra color negative film. Keep the paper fixed to compare the different Portra stocks.","Portra 系列中感光度为 ISO 160 的彩色负片。可固定同一款相纸，对比不同感光度的胶片。"],
  "kodak_portra_400": ["The ISO 400 version of Portra color negative film. Keep the paper fixed to compare the different Portra stocks.","Portra 系列中感光度为 ISO 400 的彩色负片。可固定同一款相纸，对比不同感光度的胶片。"],
  "kodak_portra_800": ["The ISO 800 version of Portra color negative film. Keep the paper fixed to compare the different Portra stocks.","Portra 系列中感光度为 ISO 800 的彩色负片。可固定同一款相纸，对比不同感光度的胶片。"],
  "kodak_portra_800_push1": ["Portra 800 developed with a 1-stop push. Compare it with regular Portra 800 to see how extra development changes contrast.","模拟 Portra 800 增感冲洗 1 档的效果。可以和普通 Portra 800 对比，观察显影方式带来的反差变化。"],
  "kodak_portra_800_push2": ["Portra 800 developed with a 2-stop push. Compare it with regular Portra 800 to see how extra development changes contrast.","模拟 Portra 800 增感冲洗 2 档的效果。可以和普通 Portra 800 对比，观察显影方式带来的反差变化。"],
  "kodak_doublex": ["Black-and-white motion-picture negative film. Use it to explore a scene through brightness and texture.","黑白电影负片。适合用明暗层次和纹理来表现画面。"],
  "kodak_trix": ["Black-and-white reversal film. Direct scanning shows the positive image without printing it.","黑白反转片。直接扫描可以看到显影后的黑白正像。"],
  "kodak_2302": ["Black-and-white motion-picture print film, used for the final print step.","黑白电影拷贝片，在最后的印相环节生成黑白影像。"],
};

for (const id of ["fujifilm_provia_100f","fujifilm_velvia_100","kodak_ektachrome_100","kodak_kodachrome_64"]) {
  messages[id] = ["A color slide film. Select direct scanning to view the developed slide without a print step.","彩色反转片，显影后得到正像。勾选直接扫描即可查看胶片本身的效果。"];
}
for (const id of ["kodak_verita_200d","kodak_vision3_250d","kodak_vision3_50d"]) {
  messages[id] = ["Daylight-balanced color motion-picture negative film, paired here with Kodak 2383 print film.","按日光设计的彩色电影负片，默认搭配 Kodak 2383 电影拷贝片。"];
}
for (const id of ["kodak_vision3_200t","kodak_vision3_500t"]) {
  messages[id] = ["Color motion-picture negative film balanced for tungsten lamps. Compare it with a daylight stock on the same scene.","针对钨丝灯光设计的彩色电影负片。可与日光型胶片对比同一场景的颜色变化。"];
}
for (const id of ["kodak_portra_endura","kodak_ektacolor_edge","kodak_endura_premier","kodak_supra_endura","kodak_ultra_endura","fujifilm_crystal_archive_typeii"]) {
  messages[id] = ["Color photographic paper. Keep the film fixed and switch papers to compare the colors and the transition from shadows to highlights.","彩色摄影相纸。保持胶片不变，切换不同相纸，比较成片的颜色和从阴影到高光的过渡。"];
}
for (const id of ["kodak_2383","kodak_2393"]) {
  messages[id] = ["Color motion-picture print film. With the same negative, compare 2383 and 2393 to see the print’s effect on color and contrast.","彩色电影拷贝片。固定同一款负片，对比 2383 和 2393 对颜色与反差的影响。"];
}

const engineMessages = {
  "Waiting for renderer": "等待渲染器",
  "Starting engine": "启动引擎",
  "Reading photograph": "读取照片",
  "Initializing engine": "初始化引擎",
  "Rendering image": "渲染图像",
  "Developing film": "模拟胶片显影",
  "Film developed": "胶片显影完成",
  "Scanning print": "扫描印相结果",
  "Encoding output": "编码输出文件",
  "Sending image": "传送图像",
  "Invalid parameter field": "参数字段无效",
  "Runtime parameters must be a JSON object.": "高级参数需要填写 JSON 对象。",
  "Unsupported file type": "不支持此文件格式。请选择 RAW、TIFF、PNG 或 JPEG。",
  "Incomplete or oversized upload (512 MiB maximum)": "上传未完成，或文件超过 512 MiB。",
  "Invalid render request": "渲染请求无效。",
  "Invalid image": "图像无效。",
  "Unknown film": "无法识别所选胶片。",
  "Unknown paper": "无法识别所选印相材料。",
  "Image expired. Open it again.": "照片已过期，请重新打开。",
  "Invalid job ID": "任务编号无效。",
  "Duplicate job ID": "任务编号重复。",
  "Unknown mode": "渲染模式无效。",
  "Unknown output format": "导出格式无效。",
  "Unsupported backend": "不支持所选引擎。"
};

const storageKey = "spektrafilm.language";
let language = "en";
try {
  const saved = localStorage.getItem(storageKey);
  if (saved === "en" || saved === "zh-CN") language = saved;
} catch { /* Storage can be unavailable in private browsing. */ }

export function text(key) {
  return messages[key]?.[language === "en" ? 0 : 1];
}
export function engineText(message) {
  return language === "zh-CN" ? (engineMessages[message] || message) : message;
}
export function translatePage() {
  document.documentElement.lang = language;
  const attributes = { i18n: "textContent", i18nTitle: "title", i18nAlt: "alt", i18nLabel: "aria-label" };
  for (const node of document.querySelectorAll("[data-i18n], [data-i18n-title], [data-i18n-alt], [data-i18n-label]")) {
    for (const [key, attr] of Object.entries(attributes)) {
      if (!node.dataset[key]) continue;
      const value = text(node.dataset[key]);
      if (attr === "textContent") node.textContent = value;
      else node.setAttribute(attr, value);
    }
  }
}
export function switchLanguage() {
  language = language === "en" ? "zh-CN" : "en";
  try { localStorage.setItem(storageKey, language); } catch { /* Continue for this visit. */ }
  translatePage();
}
