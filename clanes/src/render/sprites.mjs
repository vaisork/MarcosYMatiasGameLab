// A distant formation and its health bars are composited as a single layer.
// The same painter runs locally on browsers without transferable canvases.
export function paint(ctx, atlas, {w,h,pixels,items}) {
  if(ctx.canvas.width!==w || ctx.canvas.height!==h) {
    ctx.canvas.width=w;ctx.canvas.height=h;
  }
  ctx.clearRect(0,0,w,h);
  for(let i=0;i<items.length;i+=5) {
    ctx.drawImage(atlas,items[i],items[i+1],32,32,
      Math.round(items[i+2]-pixels*.5),Math.round(items[i+3]-pixels*.74),pixels,pixels);
  }
  for(let i=0;i<items.length;i+=5) {
    const hp=items[i+4];
    if(!hp) continue;
    const x=Math.round(items[i+2]),y=Math.round(items[i+3]-pixels*.62);
    ctx.fillStyle='#291e30';ctx.fillRect(x-18,y,36,7);
    ctx.fillStyle='#ff6652';ctx.fillRect(x-16,y+2,Math.round(hp*32),3);
  }
}

if(typeof document==='undefined') {
  let ctx,atlas;
  self.onmessage=({data})=>{
    if(data.canvas) {
      ctx=data.canvas.getContext('2d',{willReadFrequently:true});
      atlas=data.atlas;
    } else {
      paint(ctx,atlas,data);
      self.postMessage(null);
    }
  };
}
