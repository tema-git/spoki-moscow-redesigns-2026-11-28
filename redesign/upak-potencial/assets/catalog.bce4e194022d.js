(() => {
  'use strict';
  const form=document.getElementById('search-form');
  if(!form)return;
  const {arrow,escapeHtml:esc,key}=window.Upak;
  const field=document.getElementById('catalog-query');
  const results=document.getElementById('results');
  const families=document.getElementById('catalog-families');
  const groups=document.getElementById('catalog-groups');
  const more=document.getElementById('more');
  const count=document.getElementById('result-count');
  const familyNames={all:'Каталог оборудования',machines:'Термоупаковочные машины',bottling:'Линии розлива',components:'Элементы машин',examples:'Примеры упаковки',selection:'Подбор по продукции',disinfection:'Промышленные обеззараживатели',info:'Компания и поставка'};
  const intros={all:'Термоупаковочные машины, линии розлива и отдельные узлы. Выберите направление или найдите конкретную модель.',machines:'Серийные машины для штучной и групповой упаковки, этикеток, колпачков и нестандартной продукции.',bottling:'Линии для молока, воды, напитков и других жидкостей. В каталоге также представлены отдельные элементы розлива.',components:'Термоножи, термотоннели, конвейеры и рольганги для комплектации линии.',examples:'Фотографии и примеры готовой упаковки. В карточке примера указано подходящее оборудование.',selection:'Найдите свой продукт и посмотрите, на каких машинах его можно упаковать.',disinfection:'Оборудование для промышленного обеззараживания.',info:'Контакты, отгрузка оборудования и информация компании.'};
  let items=[],f='all',g='',query='',limit=18,timer=0;
  function url(family,group,term) {
    const u=new URL('catalog.html',location.href);
    if(family!=='all')u.searchParams.set('f',family);
    if(group)u.searchParams.set('g',group);
    if(term)u.searchParams.set('q',term);
    return u;
  }
  function loadState(){
    const p=new URLSearchParams(location.search);
    f=Object.hasOwn(familyNames,p.get('f'))?p.get('f'):'all';
    g=p.get('g') || '';query=p.get('q') || '';field.value=query;limit=18;
  }
  function filtered(){
    const words=key(query).split(' ').filter(Boolean);
    return items.filter(v=>{
      if(f==='all' && !words.length && v.k!=='product')return false;
      if(f!=='all' && v.f!==f)return false;
      if(g && v.g!==g)return false;
      if(v.k==='category' && !words.length)return false;
      return words.every(w=>v.searchable.includes(w));
    });
  }
  function card(v){
    const link='p/'+encodeURIComponent(v.id)+'/';
    const im=v.im;
    const photo=im?'<div class="card-visual" style="--image-width:'+Number(im[1])+'px;--image-ratio:'+(im[1]/im[2])+'"><a class="card-image" href="'+link+'" aria-label="'+esc(v.name)+'"><img loading="lazy" decoding="async" src="'+esc(im[0])+'" width="'+im[1]+'" height="'+im[2]+'" alt="'+esc(im[3] || v.name)+'"></a></div>':'';
    return '<article class="machine-card">'+photo+'<span class="card-meta">'+esc(v.g || familyNames[v.f])+'</span><h3><a href="'+link+'">'+esc(v.name)+'</a></h3>'+(v.price?'<p class="card-price">'+esc(v.price)+'</p>':'')+'<div class="card-bottom"><a href="'+link+'">'+(v.k==='project'?'Пример':v.k==='article'&&v.f==='selection'?'Оборудование':'Подробнее')+' '+arrow+'</a></div></article>';
  }
  function render(){
    const v=filtered();
    document.getElementById('catalog-title').textContent=familyNames[f];
    document.getElementById('catalog-intro').textContent=intros[f];
    document.title=familyNames[f]+' · УПАК Потенциал';
    families.querySelectorAll('a').forEach(a=>a.setAttribute('aria-current',String(a.dataset.family===f)));
    const sub=f==='all'||f==='info' ? [] : [...new Set(items.filter(v=>v.f===f && v.k!=='category').map(v=>v.g))].filter(v=>v && v!==familyNames[f]);
    groups.innerHTML=sub.length?['',...sub].map(group=>'<a data-group="'+esc(group)+'" aria-current="'+(group===g)+'" href="'+esc(url(f,group,query).href)+'">'+esc(group || 'Все группы')+'</a>').join(''):'';
    document.getElementById('results-title').textContent=query?'Результаты поиска':g || (f==='all'?'Оборудование':familyNames[f]);
    count.textContent='Найдено: '+v.length;
    results.innerHTML=v.length ? v.slice(0,limit).map(card).join('') : '<div class="empty-results"><h3>Совпадений нет</h3><p>Измените запрос или выберите другое направление.</p><a class="quiet-link" data-clear href="catalog.html">Сбросить поиск '+arrow+'</a></div>';
    more.hidden=limit>=v.length;
    more.textContent='Показать ещё '+Math.min(18,Math.max(0,v.length-limit));
  }
  function navigate(nextFamily,nextGroup,nextQuery,replace=false){
    clearTimeout(timer);
    const u=url(nextFamily,nextGroup,nextQuery);
    if(location.href!==u.href) history[replace?'replaceState':'pushState'](null,'',u);
    loadState();render();
  }
  function init(){
    families.addEventListener('click',e=>{
      const a=e.target.closest('[data-family]');if(!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
      e.preventDefault();navigate(a.dataset.family,'',field.value.trim());
    });
    groups.addEventListener('click',e=>{
      const a=e.target.closest('[data-group]');if(!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
      e.preventDefault();navigate(f,a.dataset.group,field.value.trim());
    });
    results.addEventListener('click',e=>{if(e.target.closest('[data-clear]')){e.preventDefault();navigate('all','','');}});
    form.addEventListener('submit',e=>{e.preventDefault();navigate(f,g,field.value.trim());});
    field.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>navigate(f,g,field.value.trim(),true),200);});
    more.addEventListener('click',()=>{
      const v=filtered(), start=limit;limit+=18;
      results.insertAdjacentHTML('beforeend',v.slice(start,limit).map(card).join(''));
      more.hidden=limit>=v.length;more.textContent='Показать ещё '+Math.min(18,Math.max(0,v.length-limit));
      if(document.activeElement===more || more.hidden)results.children[start]?.querySelector('h3 a')?.focus({preventScroll:true});
    });
    window.addEventListener('popstate',()=>{loadState();render();});
  }
  fetch('assets/search.3f690b04ccf8.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{
    items=data.map(v=>({...v,searchable:key([v.name,v.title,v.g,familyNames[v.f],v.extra || ''].join(' '))}));
    loadState();render();init();
  }).catch(()=>{
    count.textContent='Откройте раздел в указателе';
    const fallback=document.getElementById('catalog-static-index');if(fallback)fallback.hidden=false;
  });
})();
