export function usesTouchControls({maxTouchPoints=0,coarsePointer=false}={}){return maxTouchPoints>0||coarsePointer;}
export function withoutShortcutHint(text){return text.replace(/\s*\([^)]*(?:Enter|Ctrl|Cmd|⌘|Alt)[^)]*\)|\s*\(D\)/g,'').trim();}
