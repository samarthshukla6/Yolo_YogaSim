
/** Map MoveNet video pixel coords to canvas display coords (object-cover + optional mirror) */
export function videoToDisplayCoords(
    x,
    y,
    videoW,
    videoH,
    displayW,
    displayH,
    mirror = true
) {
    const videoAspect = videoW / videoH;
    const displayAspect = displayW / displayH;

    let scale;
    let offsetX = 0;
    let offsetY = 0;

    if (videoAspect > displayAspect) {
        scale = displayH / videoH;
        offsetX = (displayW - videoW * scale) / 2;
    } else {
        scale = displayW / videoW;
        offsetY = (displayH - videoH * scale) / 2;
    }

    let dx = x * scale + offsetX;
    const dy = y * scale + offsetY;

    if (mirror) {
        dx = displayW - dx;
    }

    return { x: dx, y: dy };
}

export function drawSegment(ctx, [mx, my], [tx, ty], color, lineWidth = 6) {
    ctx.beginPath()
    ctx.moveTo(mx, my)
    ctx.lineTo(tx, ty)
    ctx.lineWidth = lineWidth
    ctx.lineCap = "round"
    ctx.strokeStyle = color
    ctx.stroke()
}

export function drawPoint(ctx, x, y, r, color, outlineWidth = 2) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = outlineWidth;
    ctx.fill();
    ctx.stroke();
}

/** Scale MoveNet keypoint from video pixel space to canvas display space (object-cover) */
export function toCanvasCoords(x, y, videoW, videoH, canvasW, canvasH) {
    const videoAspect = videoW / videoH;
    const canvasAspect = canvasW / canvasH;

    let scale;
    let offsetX = 0;
    let offsetY = 0;

    if (videoAspect > canvasAspect) {
        scale = canvasH / videoH;
        offsetX = (canvasW - videoW * scale) / 2;
    } else {
        scale = canvasW / videoW;
        offsetY = (canvasH - videoH * scale) / 2;
    }

    return {
        x: x * scale + offsetX,
        y: y * scale + offsetY,
    };
}
