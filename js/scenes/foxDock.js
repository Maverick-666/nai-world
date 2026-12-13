// 临时越框画布只画狐狸，事件仍由原来的观察箱和按钮接收。
export class FoxDock {
  constructor(canvas,button,enabled,rotated) {
    this.canvas=canvas;
    this.button=button;
    this.enabled=enabled;
    this.rotated=rotated;
  }
  available() {
    const r=this.button.getBoundingClientRect();
    return this.enabled() && r.width>0 && r.height>0 && r.top>=0 && r.left>=0 &&
      r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
  }
  // 先还原为未旋转的画布坐标，再令嘴尖与按钮中心重合。
  target() {
    const r=this.canvas.getBoundingClientRect(), b=this.button.getBoundingClientRect();
    const x=b.left+b.width/2, y=b.top+b.height/2;
    return this.rotated()?{x:y-r.top,y:r.right-x}:{x:x-r.left,y:y-r.top};
  }
  direction(f) {
    return this.target().x<(f.half+f.x-f.camera)*f.unit?-1:1;
  }
  frame(t,f) {
    if (!this.available()) return false;
    if (!this.layer) {
      const el=document.createElement("canvas");
      el.width=627; el.height=400;
      el.className="fox-flight";
      el.setAttribute("aria-hidden","true");
      (document.fullscreenElement || document.body).append(el);
      this.layer=el;
    }
    const el=this.layer, c=el.getContext("2d");
    const to=this.target(), r=this.canvas.getBoundingClientRect();
    const scale=.63*f.size*f.unit;
    const x=(f.half+f.x-f.camera)*f.unit;
    const y=(f.y+f.top)*f.unit;
    const u=Math.min(1,(.5-Math.abs(t-.5))/.47);
    const arc=4*u*(1-u);
    const dx=to.x-x, dy=to.y-y;
    const angle=Math.atan2(dy,Math.max(1,Math.abs(dx)))*u;
    const mouthX=(1-u)*(x+f.face*200*scale)+u*to.x;
    const mouthY=(1-u)*(y-165*scale)+u*to.y-116*f.unit*arc;
    const turn=this.rotated();
    const left=turn?r.right-mouthY:r.left+mouthX, top=turn?r.top+mouthX:r.top+mouthY;
    const bite=t>=.5;
    if (bite && !this.stolen) {
      this.stolen=true;
      this.button.classList.add("fox-missing");
      this.button.title="鸡腿去哪了？";
      this.button.setAttribute("aria-label",this.button.title);
    }
    c.clearRect(0,0,627,400);
    c.drawImage(bite && f.images.carry?f.images.carry:f.images.study,0,0,627,400,0,0,627,400);
    if (bite && !f.images.carry) f.drumstick(c,578,225,92);
    const s=scale*(1-.28*u);
    el.style.transform="translate("+left+"px,"+top+"px) rotate("+((turn?Math.PI/2:0)+angle*f.face)+
      "rad) scale("+f.face*s+","+s+") translate("+(bite?-540:-555)+"px,-183px)";
    return true;
  }
  hide() {
    this.layer?.remove();
    this.layer=null;
  }
  reset() {
    this.hide();
    this.stolen=false;
    this.button.classList.remove("fox-missing");
    this.button.title="鸡腿";
    this.button.setAttribute("aria-label","鸡腿");
  }
}
