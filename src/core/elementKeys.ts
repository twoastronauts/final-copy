import {ELEMENTS} from './types';
// The two numeric banks give every built-in element a distinct shortcut.
export const elementKeys=Object.fromEntries(ELEMENTS.map((name,i)=>[name,(i<10?'Ctrl+Alt+':'Ctrl+Alt+Shift+')+((i+1)%10)]));
