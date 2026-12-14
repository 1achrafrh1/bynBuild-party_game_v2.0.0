(function () {
  var L = { selected: null };
  var track = [[6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]];
  var lanes = [
    [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
    [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
    [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
    [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
  ];
  var bases = [ [[2,2],[4,2],[2,4],[4,4]], [[2,10],[4,10],[2,12],[4,12]], [[10,10],[12,10],[10,12],[12,12]], [[10,2],[12,2],[10,4],[12,4]] ];
  var colors = ['#e65353','#37b77a','#f2bd42','#4c8fe8'];
  var names = ['الأحمر','الأخضر','الأصفر','الأزرق'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function cell(x,y,fill,stroke) { return '<rect x="'+(x*40)+'" y="'+(y*40)+'" width="40" height="40" rx="3" fill="'+fill+'" stroke="'+(stroke||'#aab0bd')+'" stroke-width="1.4"/>'; }
  function circle(x,y,r,fill,stroke,sw,attrs) { return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+(stroke||'#fff')+'" stroke-width="'+(sw||2)+'" '+(attrs||'')+'/>'; }
  function svg(st) {
    var g=st.g, ids=g.order||[], ci=g.colorIndex||{}, pieces=g.pieces||{}, h='<svg viewBox="0 0 600 600" class="ludo-board" role="img" aria-label="لوحة لودو">';
    h+='<rect x="1" y="1" width="598" height="598" rx="20" fill="#f5f3ed" stroke="#d5d8e0" stroke-width="3"/>';
    var baseRects=[[0,0],[0,9],[9,9],[9,0]];
    for(var c=0;c<4;c++){
      var br=baseRects[c], x=br[0]*40,y=br[1]*40;
      h+='<rect x="'+x+'" y="'+y+'" width="240" height="240" rx="14" fill="'+colors[c]+'" opacity=".88"/>';
      h+='<rect x="'+(x+38)+'" y="'+(y+38)+'" width="164" height="164" rx="18" fill="#fff" stroke="'+colors[c]+'" stroke-width="5"/>';
      for(var k=0;k<4;k++){var bp=bases[c][k];h+=circle(bp[0]*40+20,bp[1]*40+20,19,'#f9fafc',colors[c],4);}
    }
    for(var i=0;i<track.length;i++){
      var p=track[i], fill='#fff';
      if(i===0)fill=colors[0]; if(i===13)fill=colors[1]; if(i===26)fill=colors[2]; if(i===39)fill=colors[3];
      h+=cell(p[0],p[1],fill);
    }
    for(var c2=0;c2<4;c2++)for(var j=0;j<6;j++){var q=lanes[c2][j];h+=cell(q[0],q[1],colors[c2],'#fff');}
    h+='<path d="M240 240 L360 240 L300 300 Z" fill="'+colors[0]+'"/><path d="M360 240 L360 360 L300 300 Z" fill="'+colors[3]+'"/><path d="M360 360 L240 360 L300 300 Z" fill="'+colors[2]+'"/><path d="M240 360 L240 240 L300 300 Z" fill="'+colors[1]+'"/><circle cx="300" cy="300" r="13" fill="#fff" stroke="#d7dbe4" stroke-width="2"/>';
    for(var oi=0;oi<ids.length;oi++){
      var id=ids[oi], colorIndex=Number(ci[id]||0), arr=pieces[id]||[];
      for(var pi=0;pi<4;pi++){
        var prog=arr[pi]==null?-1:arr[pi], x2,y2;
        if(prog<0){var b=bases[colorIndex][pi];x2=b[0]*40+20;y2=b[1]*40+20;}
        else if(prog<52){var t=track[(colorIndex*13+prog)%52];x2=t[0]*40+20;y2=t[1]*40+20;}
        else if(prog<58){var ln=lanes[colorIndex][prog-52];x2=ln[0]*40+20;y2=ln[1]*40+20;}
        else {x2=300+(pi%2?10:-10);y2=300+(pi<2?-10:10);}
        var sel=L.selected&&L.selected.id===id&&L.selected.piece===pi;
        h+=circle(x2,y2,13,colors[colorIndex],sel?'#fff':'#242b3d',sel?5:2,'class="ludo-token" data-a="ludopick" data-id="'+id+'" data-piece="'+pi+'"');
        h+=circle(x2-4,y2-4,3,'rgba(255,255,255,.7)','none',0);
      }
    }
    return h+'</svg>';
  }
  function playerBar(st){var g=st.g,ids=g.order||'',h='';for(var i=0;i<g.order.length;i++){var id=g.order[i],ci=g.colorIndex[id]||0;h+='<div class="ludo-player '+(g.cur===id?'active':'')+'"><i style="background:'+colors[ci]+'"></i><span>'+App.name(id)+'</span>'+(g.cur===id?' <b>●</b>':'')+'</div>';}return h;}
  function diceHtml(st){var g=st.g,vals=g.dice||[],used=g.used||[true,true],h='';for(var d=0;d<2;d++){var val=vals[d],isUsed=!!used[d];h+='<button class="ludo-die '+(isUsed?'used':'')+' '+(L.die===d?'chosen':'')+'" data-a="ludodie" data-die="'+d+'" '+(val==null||isUsed||!g.myTurn||!L.selected?'disabled':'')+'><span>'+ (val==null?'⚄':val) +'</span><small>النرد '+(d+1)+'</small></button>';}return h;}
  function render(st){var g=st.g,me=st.room.you.id,html='';
    if(g.phase==='ready')html='<div class="top"><span>🎲</span><b class="nm">'+App.name(me)+'</b><b class="logo">LUDO</b></div><div class="center"><div class="icon">🎲</div><h1>لعبة Ludo</h1><p class="muted">'+g.order.length+' لاعبين — لكل لاعب 4 قطع، واستعمل النردين للوصول إلى خط النهاية.</p><p class="muted">في انتظار المسير لبدء اللعبة...</p></div>';
    else if(g.phase==='over')html='<div class="top"><span>🏁</span><b class="nm">انتهت اللعبة</b><b class="logo">LUDO</b></div><div class="center"><div class="icon">🏆</div><h1>'+(g.winner?'فاز '+App.name(g.winner):'انتهت اللعبة')+'</h1><p class="muted">'+esc(g.last)+'</p><button class="btn" data-a="ludobegin">🔁 لعبة جديدة</button><p class="muted">انتظر المسير ليعيدك إلى غرفة الانتظار.</p></div>';
    else html='<div class="top"><span>🎲</span><b class="nm">'+App.name(me)+'</b><b class="logo">LUDO</b></div><div class="ludo-players">'+playerBar(st)+'</div><div class="ludo-board-wrap">'+svg(st)+'</div><div class="ludo-status '+(g.myTurn?'mine':'')+'">'+(g.myTurn?'دورك! ':'الدور على '+App.name(g.cur)+' — ')+esc(g.last)+'</div><div class="ludo-controls"><div class="ludo-dice-area"><div class="ludo-dice">'+diceHtml(st)+'</div><div class="ludo-hint">اختار قطعة ثم اختار النرد لتحريكها</div></div><div class="ludo-actions">'+(g.myTurn&&g.canRoll?'<button class="btn" data-a="ludoroll">🎲 رمي النردين</button>':'')+'</div></div>';
    return {key:'ludo-'+g.phase+'-'+g.seq+'-'+(L.selected?L.selected.id+L.selected.piece:'x')+'-'+(L.die==null?'x':L.die),html:html};
  }
  H.ludobegin=function(){L.selected=null;L.die=null;App.act({a:'begin'});};
  H.ludoroll=function(){L.selected=null;L.die=null;App.act({a:'roll'});};
  H.ludopick=function(d,b){var id=b.getAttribute('data-id'),piece=Number(b.getAttribute('data-piece'));if(!App.st||!App.st.g.myTurn)return;if(id!==App.st.room.you.id){App.toast('اختار قطعة ديالك');return;}if(L.selected&&L.selected.id===id&&L.selected.piece===piece)L.selected=null;else L.selected={id:id,piece:piece};App.draw();};
  H.ludodie=function(d,b){var die=Number(b.getAttribute('data-die'));if(!L.selected)return App.toast('اختار القطعة أولاً');App.act({a:'move',piece:L.selected.piece,die:die});L.selected=null;L.die=null;App.draw();};
  Games.ludo={render:render,reset:function(){L.selected=null;L.die=null;}};
})();
