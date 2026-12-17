// A trefoil with a parallel surface of ink dots, projected with a depth buffer.
const c=document.querySelector('#knot'),ctx=c.getContext('2d'),{cos,sin,PI}=Math
function render(tilt=0){
 const {width:w,height:h}=c.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2.5),scale=Math.min(w/7.8,h/7.4)
 if(!scale)return
 c.width=w*ratio;c.height=h*ratio;ctx.scale(ratio,ratio)
 let cloud=[],left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 const center=t=>[sin(t)+2*sin(2*t),cos(t)-2*cos(2*t),-1.22*sin(3*t)]
 function unit(a){const l=Math.hypot(...a);return a.map(x=>x/l)}
 function cross([a,b,c],[d,e,f]){return [b*f-c*e,c*d-a*f,a*e-b*d]}
 const angle=-.5+tilt
 function project([x,y,z]){let u=y*cos(angle)-z*sin(angle),v=y*sin(angle)+z*cos(angle);return [x*.89-u*.456,x*.456+u*.89,v]}
 const N=380,M=86
 for(let i=0;i<N;i++){const t=2*PI*i/N,p=center(t),axis=unit(center(t+.001).map((a,j)=>a-p[j])),side=unit(cross(axis,[0,0,1])),up=cross(axis,side)
 for(let j=0;j<M;j++){
 const a=j*2*PI/M+t*2,normal=side.map((n,k)=>n*cos(a)+up[k]*sin(a)),[nx,ny,nz]=project(normal)
 if(nz<-.08)continue
 const [x,y,z]=project(p.map((q,k)=>q+normal[k]*(.8+.085*cos(t*6))))
 left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom)
 cloud.push([x,y,z,Math.max(0,Math.min(1,.52+.24*nx+.35*ny-.17*nz-.1*z)),j])}}
 const k=Math.min(w*.94/(right-left),h*.84/(bottom-top));ctx.translate(w/2-k*(left+right)/2,h/2-k*(top+bottom)/2)
 cloud.sort((a,b)=>a[2]-b[2])
 for(let [x,y,z,f,j] of cloud){ctx.beginPath();ctx.fillStyle='hsl('+(226+f*7)+' 98% '+(62-f*30)+'%)';ctx.arc(x*k,y*k,k*(.014+f*.02+(j%8===0?.004:0)),0,PI*2);ctx.fill()}
}
new ResizeObserver(()=>render()).observe(c);render()
