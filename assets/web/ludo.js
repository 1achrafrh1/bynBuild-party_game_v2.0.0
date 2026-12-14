(function () {
  var L = { selected: null, die: null, rolling: false, preview: [1, 1], rollTimer: null, previewTimer: null };
  var track = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
  var lanes = [
    [[7,0],[7,1],[7,2],[7,3],[7,4],[7,5]],
    [[0,7],[1,7],[2,7],[3,7],[4,7],[5,7]],
    [[7,14],[7,13],[7,12],[7,11],[7,10],[7,9]],
    [[14,7],[13,7],[12,7],[11,7],[10,7],[9,7]]
  ];
  var bases = [ [[2,2],[4,2],[2,4],[4,4]], [[2,10],[4,10],[2,12],[4,12]], [[10,10],[12,10],[10,12],[12,12]], [[10,2],[12,2],[10,4],[12,4]] ];
  var baseRects = [[0,0],[0,9],[9,9],[9,0]];
  var colors = ['#e65353','#37b77a','#f2bd42','#4c8fe8'];
  var names = ['الأحمر','الأخضر','الأصفر','الأزرق'];
  var safe = {0:1,8:1,13:1,21:1,26:1,34:1,39:1,47:1};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function circle(x,y,r,fill,stroke,sw,attrs) { return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+(stroke||'#fff')+'" stroke-width="'+(sw||2)+'" '+(attrs||'')+'/>'; }
  function rect(x,y,w,h,fill,stroke,rx) { return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(rx||2)+'" fill="'+fill+'" stroke="'+(stroke||'#aab0bd')+'" stroke-width="1.2"/>'; }
  function cell(x,y,fill,number,star) {
    var px=x*40, py=y*40;
    return rect(px,py,40,40,fill,'#aeb5c4',3) + (star ? '<text x="'+(px+20)+'" y="'+(py+19)+'" text-anchor="middle" font-size="15" fill="#d19a26">★</text><text x="'+(px+20)+'" y="'+(py+33)+'" text-anchor="middle" font-size="8" font-weight="900" fill="#536078">'+number+'</text>' : '<text x="'+(px+20)+'" y="'+(py+24)+'" text-anchor="middle" font-size="11" font-weight="900" fill="#536078">'+number+'</text>');
  }
  function canPiece(g,id,pi) {
    if (!g.myTurn || id !== App.st.room.you.id || !g.dice) return false;
    var p=(g.pieces[id]||[])[pi];
    for(var d=0;d<2;d++) if(!g.used[d] && (p===-1 ? g.dice[d]===6 : p<58 && p+g.dice[d]<=58)) return true;
    return false;
  }
  function svg(st) {
    var g=st.g, ids=g.order||[], ci=g.colorIndex||{}, pieces=g.pieces||{};
    var h='<svg viewBox="0 0 600 600" class="ludo-board" role="img" aria-label="لوحة لودو مرقمة">';
    h+='<defs><filter id="tokenShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".38"/></filter></defs>';
    h+='<rect x="1" y="1" width="598" height="598" rx="20" fill="#f8f7f2" stroke="#d6d9e1" stroke-width="3"/>';
    for(var c=0;c<4;c++){
      var br=baseRects[c],x=br[0]*40,y=br[1]*40;
      h+='<rect x="'+x+'" y="'+y+'" width="240" height="240" rx="13" fill="'+colors[c]+'"/>';
      h+='<rect x="'+(x+35)+'" y="'+(y+35)+'" width="170" height="170" rx="18" fill="#fff" stroke="'+colors[c]+'" stroke-width="5"/>';
      h+='<text x="'+(x+120)+'" y="'+(y+24)+'" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">'+names[c]+'</text>';
      for(var k=0;k<4;k++){var bp=bases[c][k];h+=circle(bp[0]*40+20,bp[1]*40+20,18,'#f8f9fc',colors[c],4);}
    }
    for(var i=0;i<track.length;i++){
      var p=track[i],fill='#fff';
      if(i===0)fill=colors[0]; if(i===13)fill=colors[1]; if(i===26)fill=colors[2]; if(i===39)fill=colors[3];
      h+=cell(p[0],p[1],fill,i+1,!!safe[i]);
    }
    for(var c2=0;c2<4;c2++)for(var j=0;j<6;j++){
      var q=lanes[c2][j];
      h+=cell(q[0],q[1],colors[c2],53+j,false);
    }
    h+='<path d="M240 240 L360 240 L300 300 Z" fill="'+colors[0]+'" stroke="#fff" stroke-width="2"/><path d="M360 240 L360 360 L300 300 Z" fill="'+colors[3]+'" stroke="#fff" stroke-width="2"/><path d="M360 360 L240 360 L300 300 Z" fill="'+colors[2]+'" stroke="#fff" stroke-width="2"/><path d="M240 360 L240 240 L300 300 Z" fill="'+colors[1]+'" stroke="#fff" stroke-width="2"/><circle cx="300" cy="300" r="10" fill="#fff" stroke="#c9ced8" stroke-width="2"/>';
    h+='<text x="300" y="386" text-anchor="middle" font-size="10" font-weight="900" fill="#fff">FINISH</text>';
    for(var oi=0;oi<ids.length;oi++){
      var id=ids[oi], colorIndex=Number(ci[id]||0), arr=pieces[id]||[];
      for(var pi=0;pi<4;pi++){
        var prog=arr[pi]==null?-1:arr[pi], x2,y2;
        if(prog<0){var b=bases[colorIndex][pi];x2=b[0]*40+20;y2=b[1]*40+20;}
        else if(prog<52){var t=track[(colorIndex*13+prog)%52];x2=t[0]*40+20;y2=t[1]*40+20;}
        else if(prog<58){var ln=lanes[colorIndex][prog-52];x2=ln[0]*40+20;y2=ln[1]*40+20;}
        else {var off=[[-11,-11],[11,-11],[-11,11],[11,11]][pi];x2=300+off[0];y2=300+off[1];}
        var sel=L.selected&&L.selected.id===id&&L.selected.piece===pi;
        var valid=canPiece(g,id,pi);
        h+=circle(x2,y2,13,colors[colorIndex],sel?'#fff':(valid?'#17213c':'#343b4b'),sel?5:(valid?4:2),'class="ludo-token '+(valid?'valid':'')+'" filter="url(#tokenShadow)" data-a="ludopick" data-id="'+id+'" data-piece="'+pi+'"');
        h+=circle(x2-4,y2-4,3,'rgba(255,255,255,.8)','none',0);
        if(valid) h+=circle(x2,y2,17,'none','#f0b743',2,'stroke-dasharray="3 3" pointer-events="none"');
      }
    }
    return h+'</svg>';
  }
  function playerBar(st){var g=st.g,ids=g.order||[],h='';for(var i=0;i<ids.length;i++){var id=ids[i],ci=g.colorIndex[id]||0;h+='<div class="ludo-player '+(g.cur===id?'active':'')+'"><i style="background:'+colors[ci]+'"></i><span>'+esc(App.name(id))+'</span>'+(g.cur===id?' <b>دوره</b>':'')+'</div>';}return h;}
  function diceHtml(st){
    var g=st.g,vals=g.dice||[],used=g.used||[true,true],h='';
    for(var d=0;d<2;d++){
      var val=L.rolling?L.preview[d]:(vals[d]==null?'⚄':vals[d]);
      var canRoll=g.myTurn&&g.canRoll&&!L.rolling;
      var selectedProgress=L.selected&&g.pieces[L.selected.id]?g.pieces[L.selected.id][L.selected.piece]:null;
      var selectedCan=selectedProgress!==null&&(selectedProgress===-1?vals[d]===6:(selectedProgress<58&&selectedProgress+vals[d]<=58));
      var canUse=g.myTurn&&vals[d]!=null&&!used[d]&&!!L.selected&&selectedCan&&!L.rolling;
      var action=canRoll?'ludoroll':'ludodie';
      var disabled=!(canRoll||canUse);
      h+='<button class="ludo-die '+(used[d]?'used':'')+' '+(L.rolling?'rolling':'')+' '+(L.die===d?'chosen':'')+'" data-a="'+action+'" data-die="'+d+'" '+(disabled?'disabled':'')+'><span class="die-face">'+val+'</span><small>'+(canRoll?'اضغط للرمي':'النرد '+(d+1))+'</small></button>';
    }
    return h;
  }
  function render(st){
    var g=st.g,me=st.room.you.id,html='';
    if(g.phase==='ready') html='<div class="top"><span>🎲</span><b class="nm">'+esc(App.name(me))+'</b><b class="logo">LUDO</b></div><div class="center"><div class="icon">🎲</div><h1>لعبة Ludo</h1><p class="muted">'+g.order.length+' لاعبين — 4 قطع لكل لاعب، وجوج ديال النرد.</p><p class="muted">في انتظار المسير ليبدأ اللعبة...</p></div>';
    else if(g.phase==='over') html='<div class="top"><span>🏁</span><b class="nm">انتهت اللعبة</b><b class="logo">LUDO</b></div><div class="center"><div class="icon">🏆</div><h1>'+(g.winner?'فاز '+esc(App.name(g.winner)):'انتهت اللعبة')+'</h1><p class="muted">'+esc(g.last)+'</p><button class="btn" data-a="ludobegin">🔁 لعبة جديدة</button><p class="muted">انتظر المسير ليعيدك إلى غرفة الانتظار.</p></div>';
    else html='<div class="top"><span>🎲</span><b class="nm">'+esc(App.name(me))+'</b><b class="logo">LUDO</b></div><div class="ludo-players">'+playerBar(st)+'</div><div class="ludo-turn '+(g.myTurn?'mine':'')+'"><span>'+(g.myTurn?'⭐ دورك الآن':'⏳ الدور على '+esc(App.name(g.cur)))+'</span><small>'+esc(g.last)+'</small></div><div class="ludo-board-wrap">'+svg(st)+'</div><div class="ludo-controls"><div class="ludo-dice-area"><div class="ludo-dice">'+diceHtml(st)+'</div><div class="ludo-hint">'+(g.myTurn?(g.canRoll?'اضغط على أي نرد لرمي النردين':'اختار قطعة ديالك ثم النرد المناسب لتحريكها'):'انتظر حتى يوصل دورك')+'</div></div><div class="ludo-actions"><span class="ludo-rule">6 لإخراج القطعة<br>والوصول بالضبط للنهاية</span></div></div>';
    return {key:'ludo-'+g.phase+'-'+g.seq+'-'+(L.selected?L.selected.id+L.selected.piece:'x')+'-'+(L.die==null?'x':L.die)+'-'+(L.rolling?'roll':'still'),html:html};
  }
  function stopRoll(){if(L.previewTimer){clearInterval(L.previewTimer);L.previewTimer=null;}if(L.rollTimer){clearTimeout(L.rollTimer);L.rollTimer=null;}L.rolling=false;}
  H.ludobegin=function(){L.selected=null;L.die=null;stopRoll();App.act({a:'begin'});};
  H.ludoroll=function(){
    if(L.rolling||!App.st||!App.st.g.myTurn||!App.st.g.canRoll)return;
    L.selected=null;L.die=null;L.rolling=true;L.rollSeq=App.st.g.seq;L.preview=[1,1];App.draw();
    L.previewTimer=setInterval(function(){L.preview=[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)];var fs=document.querySelectorAll('.die-face');for(var i=0;i<fs.length&&i<2;i++)fs[i].textContent=String(L.preview[i]);},75);
    L.rollTimer=setTimeout(function(){if(L.previewTimer){clearInterval(L.previewTimer);L.previewTimer=null;}App.act({a:'roll'});L.rollTimer=setTimeout(function(){if(L.rolling){stopRoll();App.draw();}},2200);},900);
  };
  H.ludopick=function(d,b){var id=b.getAttribute('data-id'),piece=Number(b.getAttribute('data-piece'));if(!App.st||!App.st.g.myTurn)return;if(id!==App.st.room.you.id){App.toast('اختار قطعة ديالك');return;}if(L.selected&&L.selected.id===id&&L.selected.piece===piece)L.selected=null;else L.selected={id:id,piece:piece};App.draw();};
  H.ludodie=function(d,b){var die=Number(b.getAttribute('data-die'));if(!L.selected)return App.toast('اختار القطعة أولاً');App.act({a:'move',piece:L.selected.piece,die:die});L.die=null;L.selected=null;App.draw();};
  Games.ludo={render:render,reset:function(){stopRoll();L.selected=null;L.die=null;},onState:function(st){if(L.rolling&&st.g&&st.g.seq!==L.rollSeq)stopRoll();}};
})();
