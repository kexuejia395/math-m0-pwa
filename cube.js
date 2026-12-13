'use strict';
function setupCube(canvas, label) {
  const points = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
                  [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  const faces = [
    [[0,1,2,3],[59,142,201]], [[4,5,6,7],[65,201,183]],
    [[0,3,7,4],[91,154,231]], [[1,2,6,5],[85,137,213]],
    [[0,1,5,4],[239,167,91]], [[3,2,6,7],[157,234,221]]
  ];
  let yaw = .65, pitch = .48, draw;
  function render() {
    const a = Math.cos(yaw), b = Math.sin(yaw);
    const c = Math.cos(pitch), d = Math.sin(pitch);
    const vertices = points.map(([x,y,z]) => {
      const depth = a*z - b*x;
      return [(a*x+b*z)*.51, (c*y-d*depth)*.51, (c*depth+d*y)*.51];
    });
    draw(vertices);
  }
  function useCanvas() {
    const ctx = canvas.getContext('2d');
    if (!ctx) { label.textContent = '无法绘制'; return () => {}; }
    label.textContent = 'Canvas 投影 · 降级';
    return v => {
      const meanZ = ([ids]) => ids.reduce((n,i) => n+v[i][2],0);
      ctx.clearRect(0,0,720,720);
      for (const [ids,rgb] of faces.slice().sort((l,r)=>meanZ(l)-meanZ(r))) {
        ctx.beginPath();
        for (const i of ids) ctx.lineTo(360*(1+v[i][0]),360*(1-v[i][1]));
        ctx.closePath();
        ctx.fillStyle = 'rgb('+rgb.join(',')+')';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#e3fff9';
        ctx.stroke();
      }
    };
  }
  function useGL(gl) {
    const program = gl.createProgram();
    function attach(type,code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, '#version 300 es\n'+code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error('shader');
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,'in vec3 position; void main(){gl_Position=vec4(position.xy,-position.z,1.0);}');
    attach(gl.FRAGMENT_SHADER,'precision mediump float; uniform vec3 color; out vec4 frag; void main(){frag=vec4(color,1.0);}');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('program');
    gl.useProgram(program);
    const loc = gl.getAttribLocation(program,'position');
    const color = gl.getUniformLocation(program,'color');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.polygonOffset(1,1);
    label.textContent = 'WebGL 2';
    return v => {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(faces.flatMap(([ids])=>ids.flatMap(i=>v[i]))),gl.DYNAMIC_DRAW);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      faces.forEach(([,rgb],i)=>{
        gl.uniform3fv(color,rgb.map(x=>x/255));
        gl.drawArrays(gl.TRIANGLE_FAN,i*4,4);
      });
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.uniform3f(color,.9,1,1);
      faces.forEach((_,i)=>gl.drawArrays(gl.LINE_LOOP,i*4,4));
    };
  }
  function init() {
    try {
      const gl = canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true});
      draw = gl ? useGL(gl) : useCanvas();
      render();
    } catch {
      label.textContent = '三维初始化失败';
      draw = () => {};
    }
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    label.textContent = '绘图上下文已丢失';
    draw = () => {};
  });
  canvas.addEventListener('webglcontextrestored',init);
  let drag;
  canvas.onpointerdown = e => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  canvas.onlostpointercapture = canvas.onpointercancel = () => { drag = null; };
  canvas.onpointermove = e => {
    if (!drag || drag.id!==e.pointerId) return;
    yaw += (e.clientX-drag.x)*.012;
    pitch += (e.clientY-drag.y)*.012;
    drag.x=e.clientX; drag.y=e.clientY;
    render();
  };
  canvas.onkeydown = e => {
    const move = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (!move) return;
    e.preventDefault();
    yaw += move[0]*.15; pitch += move[1]*.15; render();
  };
  init();
}
