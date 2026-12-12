import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync(new URL('../src/styles/site.css',import.meta.url),'utf8');
function luminance(hex){
 const channels=hex.match(/[a-f\d]{2}/gi)?.map(x=>parseInt(x,16)/255);
 if(!channels||channels.length!==3)throw Error('INVALID_COLOR');
 const linear=channels.map(n=>n<=0.04045?n/12.92:Math.pow((n+0.055)/1.055,2.4));
 return 0.2126*linear[0]+0.7152*linear[1]+0.0722*linear[2];
}
function contrast(a,b){
 const l1=luminance(a.replace('#','')),l2=luminance(b.replace('#',''));
 return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
}
test('catalogue range numbers meet WCAG AA normal-text contrast on white cards',()=>{
 const rule=css.match(/\.range-number\{([^}]+)\}/);
 assert.ok(rule,'Range numbers must retain an explicit foreground color');
 const color=rule[1].match(/color:\s*(#[\da-f]{6})/i)?.[1];
 assert.ok(color,'Missing range number color');
 assert.ok(contrast(color,'#ffffff')>=4.5,
   'Range number contrast must be at least 4.5:1 against white, got '+contrast(color,'#ffffff').toFixed(2));
});
