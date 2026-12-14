// A gesture begun inside a window must not dismiss it when released outside.
export function mountOutsideDismiss(dialog){
 const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);};
 let beganOutside=false;
 dialog.addEventListener('pointerdown',e=>beganOutside=outside(e));
 dialog.addEventListener('click',e=>{if(beganOutside&&outside(e))dialog.close();beganOutside=false;});
}
