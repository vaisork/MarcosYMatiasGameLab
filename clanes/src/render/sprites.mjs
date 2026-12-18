// A distant formation is composited as a single layer.
// The same painter runs locally on browsers without transferable canvases.
export function paint(ctx, atlas, {w,h,pixels,items}) {
  if(ctx.canvas.width!==w || ctx.canvas.height!==h) {
    ctx.canvas.width=w;ctx.canvas.height=h;
  }
  ctx.clearRect(0,0,w,h);
  for(let i=0;i<items.length;i+=4) {
    ctx.drawImage(atlas,items[i],items[i+1],32,32,
      Math.round(items[i+2]-pixels*.5),Math.round(items[i+3]-pixels*.74),pixels,pixels);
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
