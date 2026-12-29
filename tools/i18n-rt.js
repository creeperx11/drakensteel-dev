/* DRAKENSTEEL translation layer (built into the *.es.html pages).
 * The forge runs in English underneath; this swaps the text people see.
 * GF_DICT maps English to the translation. Every run of digits in a key is
 * written as #, and the translation has the same number of #, in the same order.
 * GF_PAT is a list of [regex source, replacement] for sentence shapes; $1.. are
 * translated again before they are put back. gfSplit is shared with
 * tools/i18n.js, so the pieces looked up here are the pieces that were translated. */
function gfStrip(t){var a=/^[^A-Za-z0-9#(+\-−]*/.exec(t)[0],r=t.slice(a.length),b=/[^A-Za-z0-9#).!?%]*$/.exec(r)[0];return[a,r.slice(0,r.length-b.length),b]}
function gfSplit(t){var o=[],re=/(?<=[.!?])\s+(?=[A-Z(#+\-])| · | \+ | \| | — | – /g,m,last=0;while((m=re.exec(t))){o.push(t.slice(last,m.index));o.push(m[0]);last=m.index+m[0].length}o.push(t.slice(last));return o}
var GF_I18N=(function(){
  var D=window.GF_DICT||{},P=(window.GF_PAT||[]).map(function(p){return[new RegExp(p[0]),p[1]]}),C=new Map(),done=new WeakMap(),on=!!window.GF_LANG;
  function fill(v,nums){var i=0;return v.replace(/#/g,function(){return i<nums.length?nums[i++]:'#'})}
  function look(s){var nums=s.match(/\d+/g)||[],k=s.replace(/\d+/g,'#'),v=D[k];return v==null?null:fill(v,nums)}
  function core(s){if(!s)return s;var v=look(s);if(v!=null)return v;
    for(var i=0;i<P.length;i++){var m=P[i][0].exec(s);if(m)return P[i][1].replace(/\$(\d)/g,function(x,n){return tr(m[+n]||'')})}
    var parts=gfSplit(s);if(parts.length>1)return parts.map(function(p,i){return i%2?p:tr(p)}).join('');
    var c=/^([A-Z][\w' \-\/]{1,40}): (.+)$/.exec(s);if(c)return tr(c[1])+': '+tr(c[2]);
    return s}
  function tr(s){if(!on||s==null)return s;s=String(s);if(!/[A-Za-z]{2}/.test(s))return s;if(C.has(s))return C.get(s);
    var m=/^(\s*)([\s\S]*?)(\s*)$/.exec(s),x=gfStrip(m[2].replace(/\s+/g,' ')),r=m[1]+x[0]+core(x[1])+x[2]+m[3];if(C.size>40000)C.clear();C.set(s,r);return r}
  var SKIP=/^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/;
  function skip(el){for(var e=el;e&&e!==document;e=e.parentElement){if(SKIP.test(e.tagName)||e.isContentEditable||(e.hasAttribute&&e.hasAttribute('data-notr')))return true}return false}
  function node(n){if(n.nodeType===3){var v=n.nodeValue;if(done.get(n)===v||!/[A-Za-z]{2}/.test(v))return;if(n.parentElement&&skip(n.parentElement))return;var t=tr(v);done.set(n,t);if(t!==v)n.nodeValue=t;return}
    if(n.nodeType!==1||SKIP.test(n.tagName))return;attrs(n);var w=document.createTreeWalker(n,5),c;while((c=w.nextNode())){if(c.nodeType===1){if(SKIP.test(c.tagName))continue;attrs(c)}else node(c)}}
  var AT=['title','placeholder','aria-label','alt'];
  function attrs(el){for(var i=0;i<AT.length;i++){var v=el.getAttribute(AT[i]);if(v&&/[A-Za-z]{2}/.test(v)){var k='a'+AT[i];if(el[k]===v)continue;var t=tr(v);el[k]=t;if(t!==v)el.setAttribute(AT[i],t)}}
    if(el.tagName==='INPUT'&&/^(button|submit|reset)$/.test(el.type)&&el.value&&el._gfv!==el.value){var t2=tr(el.value);el._gfv=t2;el.value=t2}}
  function start(){if(!on)return;document.documentElement.lang=window.GF_LANG;document.title=tr(document.title);node(document.body);
    new MutationObserver(function(L){for(var i=0;i<L.length;i++){var m=L[i];if(m.type==='childList'){for(var j=0;j<m.addedNodes.length;j++)node(m.addedNodes[j])}else if(m.type==='characterData')node(m.target);else if(m.type==='attributes')attrs(m.target)}}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:AT});
    var t0=document.title;setInterval(function(){if(document.title!==t0){document.title=tr(document.title);t0=document.title}},1500)}
  if(on){['alert','confirm','prompt'].forEach(function(k){var o=window[k];if(o)window[k]=function(msg){var a=[].slice.call(arguments);a[0]=tr(msg);return o.apply(window,a)}});
    try{var X=CanvasRenderingContext2D.prototype;['fillText','strokeText','measureText'].forEach(function(k){var o=X[k];X[k]=function(t){var a=[].slice.call(arguments);a[0]=tr(t);return o.apply(this,a)}})}catch(e){}
    try{var sp=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=function(u){try{u.text=tr(u.text);u.lang='es-ES'}catch(e){}return sp(u)}}catch(e){}
    if(document.body)start();else document.addEventListener('DOMContentLoaded',start)}
  return{tr:tr,on:on,size:function(){return Object.keys(D).length}}})();
function gfT(s){return GF_I18N.tr(s)}
