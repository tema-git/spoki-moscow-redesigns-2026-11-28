(() => {
  'use strict';
  const bench=document.getElementById('compare-workbench');
  if(!bench) return;
  const {arrow,escapeHtml:esc,key,fillTask}=window.Upak;
  const {models,fields,defaults} = JSON.parse(document.getElementById('comparison-data').textContent);
  const byId=new Map(models.map(model=>[model.id,model]));
  const query=new URLSearchParams(location.search);
  const pair=[query.get('a'),query.get('b')].map((id,i)=>byId.has(id) ? id : defaults[i]);
  if(pair[0]===pair[1]) pair[1]=models.find(m=>m.id!==pair[0]).id;
  let side=0;
  const picker=document.getElementById('model-picker'), find=document.getElementById('find-model'), options=document.getElementById('model-options'), status=document.getElementById('compare-status');
  function sync() {
    const selected=pair.map(id=>byId.get(id));
    selected.forEach((model,i)=>{
      document.querySelector('[data-selected-name="'+i+'"]').textContent=model.name;
      document.querySelector('[data-choose="'+i+'"]').setAttribute('aria-label',(i?'Вторая машина, ':'Первая машина, ')+model.name+'. Изменить');
    });
    const rows=fields.filter(([code])=>selected.some(m=>Boolean(m.values[code]))).map(([code,label])=>
      '<dl class="spec-row"><dt>'+esc(label)+'</dt>'+selected.map(m=>'<dd>'+esc(m.values[code] || 'Уточнить')+'</dd>').join('')+'</dl>');
    rows.push('<dl class="spec-row"><dt>Подробности</dt>'+selected.map(m=>'<dd><a href="p/'+encodeURIComponent(m.id)+'/">Карточка '+arrow+'</a></dd>').join('')+'</dl>');
    document.getElementById('comparison-table').innerHTML=rows.join('');
    status.textContent='Для сравнения выбраны '+selected.map(m=>m.name).join(' и ')+'.';
  }
  function showOptions() {
    const words=key(find.value).split(' ').filter(Boolean);
    const candidates=models.filter(m=>m.id!==pair[1-side] && words.every(w=>key(m.name+' '+m.group+' '+(m.values.window || '')).includes(w)));
    if (words.length) {
      const term = words.join(' ');
      const rank = m => {
        const short = key(m.name).replace(/^мту /,'');
        if(short===term) return 0;
        return short.startsWith(term) ? 1 : 2;
      };
      candidates.sort((a,b)=>rank(a)-rank(b));
    }
    options.innerHTML=candidates.length ? candidates.map(m=>'<button type="button" data-model="'+esc(m.id)+'" aria-current="'+(m.id===pair[side])+'"><span>'+esc(m.name)+'</span><small>'+esc(m.values.price)+'</small></button>').join('') : '<p class="picker-empty">Совпадений нет. Попробуйте другую модель или размер.</p>';
  }
  bench.querySelectorAll('[data-choose]').forEach(button=>button.addEventListener('click',()=>{
    side=Number(button.dataset.choose);
    document.getElementById('picker-title').textContent=side ? 'Вторая машина' : 'Первая машина';
    find.value='';showOptions();picker.showModal();find.focus();
  }));
  find.addEventListener('input',showOptions);
  find.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();options.querySelector('button')?.focus();}});
  options.addEventListener('keydown',e=>{
    const btn=e.target.closest('button');if(!btn) return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowDown'?btn.nextElementSibling:btn.previousElementSibling)?.focus();}
  });
  options.addEventListener('click',e=>{
    const b=e.target.closest('[data-model]');if(!b) return;
    pair[side]=b.dataset.model;sync();picker.close();persist();
  });
  function persist(){
    const url=new URL(location.href);url.searchParams.set('a',pair[0]);url.searchParams.set('b',pair[1]);url.searchParams.delete('interest');url.hash='compare';history.replaceState(null,'',url);
  }
  document.getElementById('reset-compare').addEventListener('click',()=>{
    pair[0]=defaults[0];pair[1]=defaults[1];sync();persist();
    status.textContent='Сравнение сброшено. '+status.textContent;
  });
  document.getElementById('transfer-comparison').addEventListener('click',()=>{
    fillTask('Интересуют '+pair.map(id=>byId.get(id).name).join(' и ')+'. Прошу подобрать комплектацию.');
  });
  sync();
})();
