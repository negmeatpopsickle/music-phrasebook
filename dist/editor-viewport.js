import {lyricFit} from './bar-lyrics.js';
// A phone keyboard and collapsing browser chrome change height, not score width.
// Ignore those changes; real width changes reflow without replacing text inputs.
export function watchEditorWidth(win,onWidthChange,delay=150){
  let width=win.innerWidth,timer;
  const resize=()=>{const next=win.innerWidth;if(next===width)return;width=next;win.clearTimeout(timer);timer=win.setTimeout(onWidthChange,delay);};
  win.addEventListener('resize',resize);
  return ()=>{win.removeEventListener('resize',resize);win.clearTimeout(timer);};
}
export function reflowLyricInputs(container,boxes){
  for(const box of boxes){const input=container.querySelector(`[data-bar-lyric="${box.bar}"]`);if(!input)continue;
    const fit=lyricFit(input.value,box.width-10);
    Object.assign(input.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px',fontSize:fit.fontSize+'px',letterSpacing:fit.spacing+'px'});
  }
}
