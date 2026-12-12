import type {EditorView} from 'prosemirror-view';
import {TextSelection, type Transaction} from 'prosemirror-state';
import type {DocumentSettings} from '../core/types';
import {addElement,blank,elementChoices,enterElement,reformat,smartMatches,tabElement,tabTarget,type Matches} from './typing';

interface MenuItem {label:string; key?:string}
interface ActiveMenu {title:string; items:MenuItem[]; selected:number; match?:Matches}

export class TypingMenu {
  private active:ActiveMenu|null = null;
  private readonly box = document.createElement('div');
  private readonly ghost = document.createElement('span');
  private readonly list = document.createElement('div');
  private readonly title = document.createElement('div');
  private resizeObserver:ResizeObserver;
  constructor(private view:EditorView, private settings:()=>DocumentSettings) {
    this.box.className = 'typing-menu';
    this.ghost.className = 'typing-ghost';
    this.ghost.setAttribute('aria-hidden','true');
    this.title.className = 'typing-menu-title';
    this.list.id = 'typing-list-'+crypto.randomUUID();
    this.list.setAttribute('role','listbox');
    this.box.append(this.title,this.list);
    this.box.hidden = this.ghost.hidden = true;
    this.box.addEventListener('mousedown',event=>event.preventDefault());
    document.body.append(this.box,this.ghost);
    document.addEventListener('scroll',this.position,true);
    window.addEventListener('resize',this.position);
    this.resizeObserver = new ResizeObserver(this.position);
    this.resizeObserver.observe(view.dom);
  }
  destroy() {
    document.removeEventListener('scroll',this.position,true);
    window.removeEventListener('resize',this.position);
    this.resizeObserver.disconnect();
    this.box.remove(); this.ghost.remove();
  }
  hide() {
    this.active = null;
    this.box.hidden = this.ghost.hidden = true;
    this.view.dom.removeAttribute('aria-controls');
    this.view.dom.removeAttribute('aria-activedescendant');
  }
  private enabled=true;
  setSuggestions(enabled:boolean) {
    this.enabled=enabled;
    if(!enabled&&this.active?.match)this.hide();
    if(enabled&&!this.active)this.suggest();
  }
  suggest(allowEmpty=false) {
    if(!this.enabled)return;
    const match = smartMatches(this.view.state,allowEmpty);
    if (!match || this.view.composing || !this.view.hasFocus()) return this.hide();
    this.show({title:match.group,items:match.options.map(label=>({label})),selected:0,match});
  }
  private elements() {
    const items = elementChoices(this.settings()).map(item=>({label:item.kind,key:item.letter}));
    const kind = this.view.state.selection.$from.parent.attrs.kind;
    this.show({title:'Elements',items,selected:Math.max(0,items.findIndex(item=>item.label===kind))});
  }
  private show(menu:ActiveMenu) {
    this.active = menu;
    this.box.hidden = false;
    this.title.textContent = menu.title;
    this.list.setAttribute('aria-label',menu.title);
    this.view.dom.setAttribute('aria-controls',this.list.id);
    this.list.replaceChildren(...menu.items.map((item,index)=>{
      const button = document.createElement('button');
      button.type = 'button'; button.tabIndex = -1; button.setAttribute('role','option');
      button.id = this.list.id+'-'+index;
      if (item.key) {
        const key = document.createElement('kbd');
        key.textContent = item.key.toUpperCase();
        button.append(key);
      }
      button.append(document.createTextNode(item.label));
      button.onclick = () => {menu.selected=index;this.accept('click');};
      return button;
    }));
    this.select(menu.selected);
  }
  private select(index:number) {
    const menu = this.active;
    if (!menu) return;
    menu.selected = (index+menu.items.length)%menu.items.length;
    const item = this.list.children[menu.selected] as HTMLElement;
    Array.from(this.list.children).forEach((button,i)=>button.setAttribute('aria-selected',String(i===menu.selected)));
    this.view.dom.setAttribute('aria-activedescendant',item.id);
    this.ghost.textContent = menu.match ? menu.items[menu.selected].label.slice(menu.match.prefix.length) : '';
    this.ghost.hidden = !this.ghost.textContent;
    this.position();
    if (item.offsetTop < this.list.scrollTop) this.list.scrollTop = item.offsetTop;
    else if (item.offsetTop+item.offsetHeight > this.list.scrollTop+this.list.clientHeight) this.list.scrollTop = item.offsetTop+item.offsetHeight-this.list.clientHeight;
  }
  private position = () => {
    if (!this.active || !this.view.dom.isConnected) return;
    const coords = this.view.coordsAtPos(this.view.state.selection.head);
    const area = this.view.dom.closest('.workspace-scroll')?.getBoundingClientRect();
    const visible = !area || (coords.bottom>=area.top && coords.top<=area.bottom && coords.left<=area.right && coords.right>=area.left);
    this.box.style.visibility = this.ghost.style.visibility = visible ? 'visible' : 'hidden';
    const x = Math.max(4,Math.min(coords.left,window.innerWidth-this.box.offsetWidth-4));
    this.box.style.left=x+'px';
    this.box.style.top=(coords.bottom+this.box.offsetHeight+4<window.innerHeight ? coords.bottom+2 : Math.max(2,coords.top-this.box.offsetHeight-2))+'px';
    const font = getComputedStyle(this.view.dom);
    this.ghost.style.fontFamily = font.fontFamily;
    const scale = this.view.dom.closest<HTMLElement>('.editor-scale')?.style.zoom;
    this.ghost.style.fontSize = parseFloat(font.fontSize)*(Number(scale)||1)+'px';
    this.ghost.style.lineHeight = (coords.bottom-coords.top)+'px';
    this.ghost.style.top=coords.top+'px';this.ghost.style.left=coords.left+'px';
  };
  private commit(tr:Transaction) {
    this.hide();
    this.view.dispatch(tr.scrollIntoView());
    this.view.focus();
  }
  private accept(key:'Enter'|'Tab'|'click') {
    const menu=this.active;
    if (!menu) return;
    const choice=menu.items[menu.selected].label;
    const tr=this.view.state.tr;
    if (!menu.match) {
      this.commit(reformat(tr,choice));
      return;
    }
    const {group,from} = menu.match;
    // Insert only the suggested suffix to preserve marks on the typed prefix.
    tr.insertText(choice.slice(menu.match.prefix.length),from+menu.match.prefix.length,tr.selection.to);
    if (key === 'click') return this.commit(tr);
    if (group === 'Scene intro' || group === 'Location') {
      tr.insertText(group === 'Scene intro' ? '. ' : ' - ');
      this.commit(tr);
      if (group === 'Location') this.suggest(true);
    } else if (group === 'Extension') {
      this.commit(tr);
    } else {
      this.commit(key==='Enter' ? enterElement(tr,this.settings()) : tabElement(tr,this.settings()));
    }
  }
  key(event:KeyboardEvent) {
    if (this.view.composing || event.isComposing || event.keyCode===229) return false;
    // Chromium dispatches selectionchange asynchronously after native word navigation.
    // Read the live caret before a structural key so fast consecutive keys split at it.
    if (event.key==='Enter' || event.key==='Tab' || (event.ctrlKey && /^(?:Digit|Numpad)\d$/.test(event.code))) {
      const selection=this.view.dom.ownerDocument.getSelection();
      if (selection?.anchorNode && selection.focusNode && this.view.dom.contains(selection.anchorNode) && this.view.dom.contains(selection.focusNode)) {
        const anchor=this.view.posAtDOM(selection.anchorNode,selection.anchorOffset);
        const head=this.view.posAtDOM(selection.focusNode,selection.focusOffset);
        const state=this.view.state;
        if ((anchor!==state.selection.anchor || head!==state.selection.head) && state.doc.resolve(anchor).parent.inlineContent && state.doc.resolve(head).parent.inlineContent)
          this.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc,anchor,head)));
      }
    }
    const state=this.view.state;
    const settings=this.settings();
    if (event.ctrlKey && !event.altKey && !event.metaKey) {
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1];
      if (digit) {
        const chord=(event.shiftKey?'Shift+':'')+digit;
        const target=elementChoices(settings).find(item=>item.chord===chord);
        if (target) {this.commit(addElement(state.tr,target.kind));return true;}
      }
    }
    if (event.ctrlKey || event.altKey || event.metaKey) return false;
    const menu=this.active;
    if (menu) {
      if (event.key==='Escape') {this.hide();event.stopPropagation();return true;}
      if (event.key==='ArrowDown' || event.key==='ArrowUp') {this.select(menu.selected+(event.key==='ArrowDown'?1:-1));return true;}
      if (!event.shiftKey && (event.key==='Enter' || event.key==='Tab')) {this.accept(event.key);return true;}
      if (!menu.match && event.key.length===1) {
        const i=menu.items.findIndex(item=>item.key===event.key.toLowerCase());
        if (i!==-1) {menu.selected=i;this.accept('click');}
        return true;
      }
    }
    const p=state.selection.$from.parent;
    if (event.key==='Enter') {
      if (event.shiftKey) this.commit(state.tr.insertText('\n'));
      else if (state.selection.empty && blank(p) && p.attrs.kind!=='Parenthetical') this.elements();
      else this.commit(enterElement(state.tr,settings));
      return true;
    }
    if (event.key==='Tab') {
      if (event.shiftKey) {
        this.hide();
        if (!state.selection.empty || !blank(p)) return false;
        this.commit(reformat(state.tr,tabTarget(p,settings,true)));
        return true;
      }
      if (p.attrs.kind==='Scene Heading' && state.selection.empty && state.selection.$from.parentOffset === p.content.size && /(?:\.\s+|\s[-–—]\s*)$/.test(p.textContent)) {
        this.suggest(true);
        if (this.active || (this.enabled && /\.\s+$/.test(p.textContent))) return true;
      }
      this.commit(tabElement(state.tr,settings));
      if (this.view.state.selection.$from.parent.attrs.kind==='Scene Heading' && /\s[-–—]\s$/.test(this.view.state.selection.$from.parent.textContent)) this.suggest(true);
      return true;
    }
    return false;
  }
}

