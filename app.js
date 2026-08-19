(() => {
  "use strict";

  const elements = {
    data: document.getElementById("postcard-data"),
    toggle: document.getElementById("postcard-toggle"),
    flipButton: document.getElementById("flip-button"),
    flipState: document.getElementById("flip-state"),
    art: document.getElementById("postcard-art"),
    frontSerial: document.getElementById("front-serial"),
    recipient: document.getElementById("back-recipient"),
    routeRecipient: document.getElementById("route-recipient"),
    message: document.getElementById("back-message"),
    sender: document.getElementById("back-sender"),
    serial: document.getElementById("back-serial"),
    date: document.getElementById("back-date"),
    downloadSocialSet: document.getElementById("download-social-set"),
    copyCaption: document.getElementById("copy-caption"),
    status: document.getElementById("page-status")
  };

  const FONT_SANS = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
  const FONT_MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', monospace";
  const FONT_SERIF = "'Songti SC', 'STSong', 'Noto Serif CJK SC', 'SimSun', serif";
  const FONT_KAI = "'Kaiti SC', 'STKaiti', 'KaiTi', '楷体', serif";
  const FONT_BRUSH = "'Qixi Brush', 'Ma Shan Zheng', 'Kaiti SC', 'STKaiti', 'KaiTi', '楷体', serif";
  const DESKTOP_URL_INTL = "https://qoder.s.gy/77";
  const DESKTOP_URL_CN = "https://qoder.s.gy/77cn";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const brushFontPromise = document.fonts && typeof document.fonts.load === "function"
    ? Promise.all([
      document.fonts.load("64px 'Qixi Brush'"),
      document.fonts.load("38px 'Qixi Brush'")
    ]).catch(() => [])
    : Promise.resolve([]);

  function parseData() {
    try {
      return JSON.parse(elements.data.textContent);
    } catch {
      return {};
    }
  }

  function normalizeText(value, maxLength) {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (/^\{\{[^}]+\}\}$/.test(trimmed)) return "";
    return Array.from(trimmed).slice(0, maxLength).join("");
  }

  const raw = parseData();
  const postcard = {
    recipient: normalizeText(raw.recipient, 24) || "所念之人",
    message: normalizeText(raw.message, 90) || "想说的话已经被郑重写下。愿今夕有回应，也愿真意终能抵达。",
    shareHook: normalizeText(raw.shareHook, 22),
    sender: normalizeText(raw.sender, 24) || "落款人",
    date: normalizeText(raw.date, 40) || "七月初七",
    serial: normalizeText(raw.serial, 32) || "QX-2026-POSTCARD"
  };

  if (!postcard.shareHook) {
    postcard.shareHook = Array.from(postcard.message).slice(0, 22).join("");
  }

  function setStatus(message) {
    elements.status.textContent = "";
    window.requestAnimationFrame(() => {
      elements.status.textContent = message;
    });
  }

  function loadImage(path) {
    return new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = path;
    });
  }

  const artImagePromise = loadImage("assets/postcard-front.png");
  const stampImagePromise = loadImage("assets/qixi-stamp.png");
  const flowerImagePromise = loadImage("assets/cotton-flower-print.png");
  const logoImagePromise = loadImage("assets/qoder-logo.png");
  let cachedAssets = null;

  function spacedName(name) {
    return Array.from(name).join(" ");
  }

  function render() {
    elements.recipient.textContent = postcard.recipient;
    if (elements.routeRecipient) {
      elements.routeRecipient.textContent = spacedName(postcard.recipient);
    }
    elements.message.textContent = postcard.message;
    elements.sender.textContent = postcard.sender;
    elements.frontSerial.textContent = postcard.serial;
    elements.serial.textContent = postcard.serial;
    elements.date.textContent = postcard.date;
  }

  function setSide(showBack) {
    elements.toggle.setAttribute("aria-pressed", showBack ? "true" : "false");
    elements.toggle.setAttribute(
      "aria-label",
      showBack ? "明信片背面。点一下翻到正面" : "明信片正面。点一下翻到背面"
    );
    elements.flipState.textContent = showBack ? "现在是背面" : "现在是正面";
    elements.flipButton.textContent = showBack ? "翻回正面" : "翻到背面";
    setStatus(showBack ? "已经翻到背面。" : "已经翻回正面。");
  }

  function toggleSide() {
    setSide(elements.toggle.getAttribute("aria-pressed") !== "true");
  }

  function makeCanvas(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function drawImageCover(context, image, x, y, width, height) {
    if (!image || !image.naturalWidth || !image.naturalHeight) {
      context.fillStyle = "#476f70";
      context.fillRect(x, y, width, height);
      return;
    }

    const imageRatio = image.naturalWidth / image.naturalHeight;
    const targetRatio = width / height;
    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = image.naturalWidth;
    let sourceHeight = image.naturalHeight;

    if (imageRatio > targetRatio) {
      sourceWidth = image.naturalHeight * targetRatio;
      sourceX = (image.naturalWidth - sourceWidth) / 2;
    } else {
      sourceHeight = image.naturalWidth / targetRatio;
      sourceY = (image.naturalHeight - sourceHeight) / 2;
    }

    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      x,
      y,
      width,
      height
    );
  }

  function drawPaperTexture(context, x, y, width, height, density = 80) {
    context.save();
    context.fillStyle = "rgba(89, 64, 48, 0.07)";
    for (let index = 0; index < density; index += 1) {
      const px = x + ((index * 137) % Math.max(1, Math.floor(width)));
      const py = y + ((index * 223) % Math.max(1, Math.floor(height)));
      const size = index % 5 === 0 ? 2 : 1;
      context.fillRect(px, py, size, size);
    }
    context.restore();
  }

  function drawSeal(context, x, y, size, glyphs, color) {
    context.save();
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = Math.max(2, size * 0.045);
    context.strokeRect(x, y, size, size);
    context.font = `400 ${Math.round(size * 0.25)}px ${FONT_KAI}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    glyphs.slice(0, 4).forEach((glyph, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      context.fillText(glyph, x + size * (0.25 + column * 0.5), y + size * (0.25 + row * 0.5));
    });
    context.restore();
  }

  function drawSideNote(context, x, y, size, color) {
    const glyphs = ["此", "栏", "通", "信"];
    context.save();
    context.fillStyle = color;
    context.font = `500 ${Math.round(size)}px ${FONT_KAI}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    glyphs.forEach((glyph, index) => {
      context.fillText(glyph, x, y + index * size * 1.42);
    });
    context.restore();
  }

  function drawPublisherChop(context, x, y, width, height, color) {
    context.save();
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = Math.max(1, height * 0.08);
    context.strokeRect(x, y, width, height);
    context.font = `700 ${Math.round(height * 0.48)}px ${FONT_MONO}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("Qoder 印", x + width / 2, y + height / 2);
    context.restore();
  }

  function drawIssuedStamp(context, image, x, y, width, height) {
    context.save();
    context.translate(x + width / 2, y + height / 2);
    context.rotate(1.5 * Math.PI / 180);
    context.shadowColor = "rgba(64, 42, 31, 0.16)";
    context.shadowBlur = Math.max(1, width * 0.02);
    context.shadowOffsetX = Math.max(1, width * 0.012);
    context.shadowOffsetY = Math.max(1, width * 0.018);
    if (image) {
      context.drawImage(image, -width / 2, -height / 2, width, height);
    } else {
      context.fillStyle = "#f3ead6";
      context.fillRect(-width / 2, -height / 2, width, height);
    }
    context.restore();
  }

  function drawPostmark(context, x, y, size, color) {
    context.save();
    context.translate(x, y);
    context.rotate(-8 * Math.PI / 180);
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = Math.max(2, size * 0.03);
    context.beginPath();
    context.arc(0, 0, size / 2, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(0, 0, size * 0.39, 0, Math.PI * 2);
    context.stroke();
    context.font = `700 ${Math.round(size * 0.13)}px ${FONT_KAI}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("星桥", 0, -size * 0.12);
    context.font = `700 ${Math.round(size * 0.1)}px ${FONT_MONO}`;
    context.fillText("07·07", 0, size * 0.08);
    context.fillText("2026", 0, size * 0.23);
    for (let index = 0; index < 3; index += 1) {
      const lineY = -size * 0.12 + index * size * 0.13;
      context.beginPath();
      context.moveTo(size * 0.42, lineY);
      context.quadraticCurveTo(size * 0.7, lineY - size * 0.04, size * 1.02, lineY);
      context.stroke();
    }
    context.restore();
  }

  function wrapText(context, text, maxWidth, maxLines = Infinity) {
    const lines = [];
    let current = "";

    Array.from(text).forEach((character) => {
      if (character === "\n") {
        if (current) lines.push(current);
        current = "";
        return;
      }

      const candidate = current + character;
      if (current && context.measureText(candidate).width > maxWidth) {
        lines.push(current);
        current = character;
      } else {
        current = candidate;
      }
    });

    if (current) lines.push(current);
    if (lines.length <= maxLines) return lines;

    const clipped = lines.slice(0, maxLines);
    let last = clipped[maxLines - 1];
    while (last && context.measureText(`${last}…`).width > maxWidth) {
      last = Array.from(last).slice(0, -1).join("");
    }
    clipped[maxLines - 1] = `${last}…`;
    return clipped;
  }

  function drawWrappedText(context, text, x, y, maxWidth, lineHeight, maxLines) {
    const lines = wrapText(context, text, maxWidth, maxLines);
    lines.forEach((line, index) => {
      context.fillText(line, x, y + index * lineHeight);
    });
    return lines.length;
  }

  function drawLogo(context, image, x, y, width) {
    if (image && image.naturalWidth && image.naturalHeight) {
      const height = width * image.naturalHeight / image.naturalWidth;
      context.drawImage(image, x, y, width, height);
      return height;
    }

    context.fillStyle = "#27211d";
    context.font = `800 ${Math.round(width * 0.22)}px ${FONT_SANS}`;
    context.fillText("Qoder", x, y + width * 0.2);
    return width * 0.23;
  }

  function drawCropMarks(context, x, y, width, height, arm) {
    const corners = [
      [x, y, 1, 1],
      [x + width, y, -1, 1],
      [x, y + height, 1, -1],
      [x + width, y + height, -1, -1]
    ];
    context.save();
    context.strokeStyle = "rgba(166,58,50,0.72)";
    context.lineWidth = Math.max(1, arm * 0.08);
    corners.forEach(([cx, cy, dx, dy]) => {
      context.beginPath();
      context.moveTo(cx + dx * arm * 0.18, cy);
      context.lineTo(cx + dx * arm, cy);
      context.moveTo(cx, cy + dy * arm * 0.18);
      context.lineTo(cx, cy + dy * arm);
      context.stroke();
    });
    context.restore();
  }

  function drawFrontCard(context, x, y, width, height, artImage, options = {}) {
    const scale = width / 1800;
    const padX = width * 0.044;
    const padTop = height * 0.094;
    const padBottom = height * 0.168;
    const artX = x + padX;
    const artY = y + padTop;
    const artWidth = width - padX * 2;
    const artHeight = height - padTop - padBottom;

    context.save();
    roundedRect(context, x, y, width, height, Math.max(4, 8 * scale));
    context.clip();
    context.fillStyle = "#f8f0df";
    context.fillRect(x, y, width, height);
    drawPaperTexture(context, x, y, width, height, 90);
    drawImageCover(context, artImage, artX, artY, artWidth, artHeight);

    context.strokeStyle = "rgba(54,39,30,0.32)";
    context.lineWidth = Math.max(1, 2 * scale);
    context.strokeRect(artX, artY, artWidth, artHeight);
    context.strokeStyle = "rgba(166,58,50,0.28)";
    context.strokeRect(artX + 2 * scale, artY + 2 * scale, artWidth, artHeight);
    drawCropMarks(context, artX, artY, artWidth, artHeight, Math.max(10, 18 * scale));

    if (options.showMeta !== false) {
      context.textBaseline = "alphabetic";
      context.textAlign = "left";
      context.fillStyle = "#7f2924";
      context.font = `500 ${Math.max(11, Math.round(22 * scale))}px ${FONT_KAI}`;
      context.fillText("七月初七", x + width * 0.048, y + height * 0.038);
      context.fillStyle = "#27211d";
      context.font = `700 ${Math.max(8, Math.round(12 * scale))}px ${FONT_MONO}`;
      context.fillText("QIXI · 2026", x + width * 0.048, y + height * 0.058);

      context.textAlign = "right";
      context.fillText(postcard.serial, x + width * 0.952, y + height * 0.046);

      context.strokeStyle = "rgba(166,58,50,0.35)";
      context.lineWidth = Math.max(1, 2 * scale);
      context.beginPath();
      context.moveTo(x + width * 0.048, y + height * 0.852);
      context.lineTo(x + width * 0.62, y + height * 0.852);
      context.stroke();

      context.textAlign = "left";
      context.fillStyle = "#27211d";
      context.font = `700 ${Math.max(15, Math.round(36 * scale))}px ${FONT_SERIF}`;
      context.fillText("Qoder 七夕明信片", x + width * 0.048, y + height * 0.9);
      context.fillStyle = "#746355";
      context.font = `700 ${Math.max(8, Math.round(14 * scale))}px ${FONT_MONO}`;
      context.fillText("TRUE WORDS / ONE POSTCARD", x + width * 0.048, y + height * 0.932);
      drawSeal(
        context,
        x + width * 0.868,
        y + height * 0.848,
        width * 0.072,
        ["真", "意", "可", "寄"],
        "#a63a32"
      );
    }

    context.restore();
    context.strokeStyle = "rgba(54,39,30,0.34)";
    context.lineWidth = Math.max(1, 2 * scale);
    roundedRect(context, x, y, width, height, Math.max(4, 8 * scale));
    context.stroke();
  }

  function drawBackCard(context, x, y, width, height, stampImage, options = {}) {
    const compact = options.compact === true;
    const scale = width / 1800;
    const border = width * 0.035;
    const dividerX = x + width * 0.62;
    const leftX = x + width * 0.085;
    const leftWidth = width * 0.49;

    context.save();
    roundedRect(context, x, y, width, height, Math.max(4, 8 * scale));
    context.clip();
    context.fillStyle = "#f8f0df";
    context.fillRect(x, y, width, height);
    drawPaperTexture(context, x, y, width, height, compact ? 70 : 110);

    context.strokeStyle = "rgba(166,58,50,0.78)";
    context.lineWidth = Math.max(2, 4 * scale);
    context.strokeRect(x + border, y + border, width - border * 2, height - border * 2);
    context.fillStyle = "rgba(166,58,50,0.72)";
    context.fillRect(dividerX, y + height * 0.085, Math.max(2, 4 * scale), height * 0.83);

    if (!compact) {
      drawSideNote(
        context,
        x + width * 0.048,
        y + height * 0.14,
        Math.max(9, Math.round(16 * scale)),
        "rgba(166,58,50,0.58)"
      );
    }

    context.fillStyle = "#7f2924";
    context.font = `400 ${Math.max(compact ? 27 : 38, Math.round(58 * scale))}px ${FONT_BRUSH}`;
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    const salutation = `${postcard.recipient}，见字：`;
    context.fillText(salutation, leftX, y + height * 0.18, leftWidth);

    let bodySize = Math.max(compact ? 27 : 38, Math.round(52 * scale));
    let bodyLineHeight = bodySize * 1.58;
    let bodyLines;
    const maxBodyHeight = height * 0.53;

    do {
      context.font = `500 ${bodySize}px ${FONT_SERIF}`;
      bodyLines = wrapText(context, postcard.message, leftWidth, 8);
      if (bodyLines.length * bodyLineHeight <= maxBodyHeight || bodySize <= (compact ? 24 : 34)) break;
      bodySize -= 2;
      bodyLineHeight = bodySize * 1.58;
    } while (bodySize > 20);

    context.fillStyle = "#2c2520";
    context.font = `500 ${bodySize}px ${FONT_SERIF}`;
    drawWrappedText(
      context,
      postcard.message,
      leftX,
      y + height * 0.29,
      leftWidth,
      bodyLineHeight,
      8
    );

    context.textAlign = "right";
    context.fillStyle = "#7f2924";
    context.font = `400 ${Math.max(compact ? 28 : 40, Math.round(58 * scale))}px ${FONT_BRUSH}`;
    context.fillText(postcard.sender, dividerX - width * 0.055, y + height * 0.86, leftWidth * 0.7);
    context.fillStyle = "#746355";
    context.font = `600 ${Math.max(10, Math.round(17 * scale))}px ${FONT_SERIF}`;
    context.fillText("谨此寄笺", dividerX - width * 0.055, y + height * 0.905);

    const routeX = dividerX + width * 0.045;
    const routeWidth = width * 0.285;
    const stampWidth = width * 0.132;
    const stampRatio = stampImage && stampImage.naturalWidth
      ? stampImage.naturalHeight / stampImage.naturalWidth
      : 1536 / 1024;
    const stampHeight = stampWidth * stampRatio;
    const stampX = x + width * 0.822;
    const stampY = y + height * 0.082;
    drawIssuedStamp(context, stampImage, stampX, stampY, stampWidth, stampHeight);
    drawPostmark(
      context,
      stampX + stampWidth * 0.04,
      stampY + stampHeight * 0.64,
      width * 0.09,
      "rgba(166,58,50,0.72)"
    );

    context.textAlign = "left";
    context.fillStyle = "#7f2924";
    context.font = `700 ${Math.max(10, Math.round(18 * scale))}px ${FONT_KAI}`;
    context.fillText("收", routeX, y + height * 0.46);
    context.fillStyle = "#27211d";
    context.font = `400 ${Math.max(compact ? 25 : 34, Math.round(44 * scale))}px ${FONT_BRUSH}`;
    const routeName = spacedName(postcard.recipient);
    context.fillText(routeName, routeX, y + height * 0.55, routeWidth);

    context.strokeStyle = "rgba(166,58,50,0.38)";
    context.lineWidth = Math.max(1, 2 * scale);
    for (let index = 0; index < 2; index += 1) {
      const lineY = y + height * (0.64 + index * 0.075);
      context.beginPath();
      context.moveTo(routeX, lineY);
      context.lineTo(x + width * 0.94, lineY);
      context.stroke();
    }

    context.fillStyle = "#746355";
    context.font = `700 ${Math.max(8, Math.round(15 * scale))}px ${FONT_MONO}`;
    context.fillText(postcard.serial, routeX, y + height * 0.865, routeWidth);
    context.fillText(postcard.date, routeX, y + height * 0.905, routeWidth);
    drawPublisherChop(
      context,
      x + width * 0.818,
      y + height * 0.852,
      width * 0.118,
      width * 0.034,
      "rgba(166,58,50,0.62)"
    );

    context.restore();
    context.strokeStyle = "rgba(54,39,30,0.34)";
    context.lineWidth = Math.max(1, 2 * scale);
    roundedRect(context, x, y, width, height, Math.max(4, 8 * scale));
    context.stroke();
  }

  function drawShareBackground(context, title, label, logoImage) {
    context.fillStyle = "#eee5d5";
    context.fillRect(0, 0, 1080, 1440);
    drawPaperTexture(context, 0, 0, 1080, 1440, 120);
    context.fillStyle = "#a63a32";
    context.fillRect(52, 0, 4, 1440);
    drawLogo(context, logoImage, 82, 58, 152);
    context.fillStyle = "#746355";
    context.font = `700 21px ${FONT_MONO}`;
    context.textAlign = "right";
    context.fillText(label, 998, 88);
    if (title) {
      context.fillStyle = "#27211d";
      context.font = `700 38px ${FONT_SERIF}`;
      context.textAlign = "left";
      context.fillText(title, 82, 172);
    }
  }

  function drawShareFooter(context, text) {
    context.fillStyle = "#746355";
    context.font = `700 20px ${FONT_SANS}`;
    context.textAlign = "left";
    context.fillText(text, 82, 1326);
    context.font = `700 16px ${FONT_MONO}`;
    context.fillText(`Qoder IDE国际版，浏览器打开：${DESKTOP_URL_INTL}`, 82, 1364);
    context.fillText(`Qoder CN IDE 中国版，浏览器打开：${DESKTOP_URL_CN}`, 82, 1394);
  }

  function makePersonalFront(artImage) {
    const canvas = makeCanvas(1800, 1200);
    drawFrontCard(canvas.getContext("2d"), 0, 0, 1800, 1200, artImage);
    return canvas;
  }

  function makePersonalBack(stampImage) {
    const canvas = makeCanvas(1800, 1200);
    drawBackCard(canvas.getContext("2d"), 0, 0, 1800, 1200, stampImage);
    return canvas;
  }

  function drawShareHook(context, x, y, maxWidth) {
    context.fillStyle = "#7f2924";
    let hookSize = 74;
    context.font = `400 ${hookSize}px ${FONT_BRUSH}`;
    context.textAlign = "left";
    while (context.measureText(postcard.shareHook).width > maxWidth && hookSize > 56) {
      hookSize -= 2;
      context.font = `400 ${hookSize}px ${FONT_BRUSH}`;
    }
    const hookLines = context.measureText(postcard.shareHook).width <= maxWidth
      ? [postcard.shareHook]
      : wrapText(context, postcard.shareHook, maxWidth, 2);
    hookLines.forEach((line, index) => {
      context.fillText(line, x, y + index * (hookSize * 1.22));
    });
    return y + hookLines.length * (hookSize * 1.22);
  }

  function makeSocialFront(artImage, logoImage) {
    const canvas = makeCanvas(1080, 1440);
    const context = canvas.getContext("2d");
    drawShareBackground(context, "", "正面", logoImage);
    drawFrontCard(context, 82, 196, 916, 611, artImage);
    drawShareHook(context, 92, 890, 880);
    drawShareFooter(context, "用 Qoder 做七夕明信片，一句话的事。");
    return canvas;
  }

  function makeSocialBack(stampImage, logoImage) {
    const canvas = makeCanvas(1080, 1440);
    const context = canvas.getContext("2d");
    drawShareBackground(context, "", "背面", logoImage);
    drawBackCard(context, 82, 280, 916, 611, stampImage);
    drawShareFooter(context, "用 Qoder 做七夕明信片，一句话的事。");
    return canvas;
  }

  function makeBothSides(artImage, stampImage) {
    const canvas = makeCanvas(1080, 1440);
    const context = canvas.getContext("2d");
    context.fillStyle = "#eee5d5";
    context.fillRect(0, 0, 1080, 1440);
    drawPaperTexture(context, 0, 0, 1080, 1440, 120);
    const cardWidth = 900;
    const cardHeight = 600;
    const gap = 48;
    const x = Math.round((1080 - cardWidth) / 2);
    const y = Math.round((1440 - cardHeight * 2 - gap) / 2);
    drawFrontCard(context, x, y, cardWidth, cardHeight, artImage);
    drawBackCard(context, x, y + cardHeight + gap, cardWidth, cardHeight, stampImage, { compact: true });
    return canvas;
  }

  const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let index = 0; index < 256; index += 1) {
      let crc = index;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
      }
      table[index] = crc >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let index = 0; index < bytes.length; index += 1) {
      crc = CRC32_TABLE[(crc ^ bytes[index]) & 255] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function u16(value) {
    return new Uint8Array([value & 255, (value >>> 8) & 255]);
  }

  function u32(value) {
    return new Uint8Array([
      value & 255,
      (value >>> 8) & 255,
      (value >>> 16) & 255,
      (value >>> 24) & 255
    ]);
  }

  function concatBytes(parts) {
    const output = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
    let offset = 0;
    parts.forEach((part) => {
      output.set(part, offset);
      offset += part.length;
    });
    return output;
  }

  function zipStore(files) {
    const encoder = new TextEncoder();
    const locals = [];
    const centrals = [];
    let offset = 0;

    files.forEach(({ name, bytes }) => {
      const nameBytes = encoder.encode(name);
      const crc = crc32(bytes);
      const local = concatBytes([
        u32(0x04034b50),
        u16(20),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(crc),
        u32(bytes.length),
        u32(bytes.length),
        u16(nameBytes.length),
        u16(0),
        nameBytes,
        bytes
      ]);
      centrals.push(concatBytes([
        u32(0x02014b50),
        u16(20),
        u16(20),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(crc),
        u32(bytes.length),
        u32(bytes.length),
        u16(nameBytes.length),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(0),
        u32(offset),
        nameBytes
      ]));
      locals.push(local);
      offset += local.length;
    });

    const centralDir = concatBytes(centrals);
    return concatBytes([
      ...locals,
      centralDir,
      u32(0x06054b50),
      u16(0),
      u16(0),
      u16(files.length),
      u16(files.length),
      u32(centralDir.length),
      u32(offset),
      u16(0)
    ]);
  }

  function canvasPngBytes(canvas) {
    const binary = atob(canvas.toDataURL("image/png").split(",")[1]);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }

  function downloadBytes(bytes, filename, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const link = document.createElement("a");
    link.download = filename;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function downloadCanvas(canvas, filename) {
    try {
      downloadBytes(canvasPngBytes(canvas), filename, "image/png");
      return true;
    } catch {
      setStatus("图片导出失败。明信片仍可直接截图保存，请稍后重试。");
      return false;
    }
  }

  async function getAssets() {
    if (cachedAssets) return cachedAssets;
    const [artImage, stampImage, flowerImage, logoImage] = await Promise.all([
      artImagePromise,
      stampImagePromise,
      flowerImagePromise,
      logoImagePromise,
      brushFontPromise
    ]);
    cachedAssets = { artImage: artImage || flowerImage, stampImage, flowerImage, logoImage };
    return cachedAssets;
  }

  function downloadSocialSet() {
    if (!cachedAssets) {
      getAssets();
      setStatus("图片还在准备，请稍后再点一次。");
      return;
    }

    const { artImage, stampImage, logoImage } = cachedAssets;
    try {
      downloadBytes(zipStore([
        { name: "qoder-qixi-front.png", bytes: canvasPngBytes(makeSocialFront(artImage, logoImage)) },
        { name: "qoder-qixi-back.png", bytes: canvasPngBytes(makeSocialBack(stampImage, logoImage)) },
        { name: "qoder-qixi-both.png", bytes: canvasPngBytes(makeBothSides(artImage, stampImage)) }
      ]), "qoder-qixi-share.zip", "application/zip");
      setStatus("图片已经下载，可以去发小红书了。");
    } catch {
      setStatus("下载失败，请再试一次。");
    }
  }

  function buildCaption() {
    return [
      "我做的七夕明信片。在 Qoder，一句话的事。",
      "",
      `「${postcard.shareHook}」`,
      "",
      "#七夕明信片 @Qoder",
      "",
      "电脑打开插件，你也可以做一张你自己的。",
      `Qoder IDE国际版：${DESKTOP_URL_INTL}`,
      `Qoder CN IDE 中国版：${DESKTOP_URL_CN}`
    ].join("\n");
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Continue to the local selection fallback.
    }

    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      helper.remove();
    }
  }

  async function copyCaption() {
    const copied = await copyText(buildCaption());
    setStatus(copied ? "文案已复制。发笔记带 #七夕明信片，艾特 @Qoder。" : "复制失败，请再试一次。");
  }

  elements.toggle.addEventListener("click", toggleSide);
  elements.flipButton.addEventListener("click", () => {
    toggleSide();
    elements.toggle.focus({ preventScroll: true });
  });
  elements.downloadSocialSet.addEventListener("click", downloadSocialSet);
  elements.copyCaption.addEventListener("click", copyCaption);

  elements.art.addEventListener("error", () => {
    elements.art.src = "assets/cotton-flower-print.png";
    setStatus("正面插画暂不可用，已经换成默认木棉正面。");
  }, { once: true });

  if (typeof reduceMotion.addEventListener === "function") {
    reduceMotion.addEventListener("change", () => {
      setSide(elements.toggle.getAttribute("aria-pressed") === "true");
    });
  }

  render();
  setSide(false);
  getAssets();
})();
