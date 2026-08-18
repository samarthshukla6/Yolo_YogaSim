
export function drawSegment(ctx, [mx, my], [tx, ty], color) {
    ctx.beginPath()
    ctx.moveTo(mx, my)
    ctx.lineTo(tx, ty)
    ctx.lineWidth = 4
    ctx.strokeStyle = color
    ctx.stroke()
}

export function drawPoint(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
}

/** Scale MoveNet keypoint from video pixel space to canvas pixel space */
export function toCanvasCoords(x, y, videoW, videoH, canvasW, canvasH) {
    return {
        x: (x / videoW) * canvasW,
        y: (y / videoH) * canvasH,
    };
}
