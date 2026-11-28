import {it,expect} from 'vitest';
import {importFdx,exportFdx} from '../src/core/fdx';
import {DOMParser} from '@xmldom/xmldom';
it('maps native units and element behavior and keeps embedded note paragraphs outside script text',()=>{
 const source='<FinalDraft DocumentType="Script" Template="No" Version="5"><Content><Paragraph Type="Character" Bookmark="x"><Text CustomRun="preserve">ADA</Text><ScriptNote><Paragraph Type="General"><Text>Private note</Text></Paragraph></ScriptNote></Paragraph></Content><PageLayout TopMargin="72" BottomMargin="54"><PageSize Width="8.50" Height="11"/></PageLayout><ElementSettings Type="Character"><FontSpec Font="Courier Test" Size="12" Style="AllCaps"/><ParagraphSpec LeftIndent="3.50" RightIndent="7.25" SpaceBefore="12"/><Behavior TabKey="Transition" ReturnKey="Dialogue"/></ElementSettings></FinalDraft>';
 const {document:d}=importFdx(source);
 expect(d.paragraphs).toHaveLength(1);expect(d.settings.marginBottom).toBe(54);
 expect(d.settings.elements.Character).toMatchObject({left:144,right:18,next:'Dialogue',tab:'Transition'});
 d.paragraphs[0].text='ADA LEE';
 const out=exportFdx(d);expect(out).toContain('CustomRun="preserve"');expect(out).toContain('<ScriptNote><Paragraph Type="General"><Text>Private note</Text>');
 const native=new DOMParser().parseFromString(out,'text/xml');expect(native.getElementsByTagName('PageLayout')[0].getAttribute('TopMargin')).toBe('72');expect(importFdx(out).document.paragraphs[0].text).toBe('ADA LEE');
});
