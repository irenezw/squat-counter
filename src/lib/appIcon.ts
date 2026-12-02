/** Draws the desktop app's icon: "+10" on an orange rounded square. Returns a PNG data URL. */
export function drawAppIcon(): string | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const margin = 20;
  const side = 216;
  const radius = 50;
  context.beginPath();
  context.moveTo(margin + radius, margin);
  context.arcTo(margin + side, margin, margin + side, margin + side, radius);
  context.arcTo(margin + side, margin + side, margin, margin + side, radius);
  context.arcTo(margin, margin + side, margin, margin, radius);
  context.arcTo(margin, margin, margin + side, margin, radius);
  context.closePath();
  context.fillStyle = "#e4572e";
  context.fill();

  context.fillStyle = "#ffffff";
  context.font = '700 100px "Helvetica Neue", Arial, sans-serif';
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("+10", 128, 134);
  return canvas.toDataURL("image/png");
}
