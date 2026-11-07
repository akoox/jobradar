export function renderCountryExclusions(root,{value,countries,countryNames,t,e,icon}){
 const selected=new Set((value||'').split(',').filter(Boolean));
 const names=code=>t(countryNames[code]||code);
 root.innerHTML=`<div class="country-exclusions-heading"><strong>${t('Exclude countries')}</strong><button type="button" data-exclude-reset>${t('Clear exclusions')}</button></div><p class="country-exclusions-help">${t('Hide listings mentioning these countries, including multi-location roles. Worldwide roles without a named country remain visible.')}</p><div class="country-exclusion-chips"></div><details class="country-exclusion-picker"><summary>${icon('globe')}<span>${t('Choose countries to exclude')}</span><span class="country-exclusion-count"></span>${icon('chevron')}</summary><label class="country-exclusion-search">${icon('search')}<input type="search" aria-label="${t('Search countries')}" placeholder="${t('Search countries')}" autocomplete="off"></label><div class="country-exclusion-list" role="group" aria-label="${t('Exclude countries')}">${countries.filter(code=>code!=='all').sort((a,b)=>names(a).localeCompare(names(b))).map(code=>`<label data-country-option="${code}"><input type="checkbox" data-exclude-country="${code}" ${selected.has(code)?'checked':''}><span>${e(names(code))}</span><small>${code}</small></label>`).join('')}</div><p class="country-exclusion-empty" hidden>${t('No countries found')}</p></details><p class="country-exclusion-conflict" hidden>${t('This location is also excluded. Exclusions take priority; change the location or remove its exclusion.')}</p>`;
 const sync=()=>{
  root.querySelectorAll('[data-exclude-country]').forEach(input=>input.checked=selected.has(input.dataset.excludeCountry));
  root.querySelector('.country-exclusion-chips').innerHTML=selected.size?[...selected].map(code=>`<button type="button" data-unexclude-country="${code}" aria-label="${e(t('Include again')+' '+names(code))}">${icon('x')}${e(names(code))}</button>`).join(''):`<span>${t('No countries excluded')}</span>`;
  root.querySelector('.country-exclusion-count').textContent=String(selected.size);
  root.querySelector('[data-exclude-reset]').disabled=!selected.size;
  const location=root.closest('.dialog-body').querySelector('[name="country"]')?.value;
  root.querySelector('.country-exclusion-conflict').hidden=!selected.has(location);
 };
 root.addEventListener('change',event=>{const input=event.target.closest('[data-exclude-country]');if(input){if(input.checked)selected.add(input.dataset.excludeCountry);else selected.delete(input.dataset.excludeCountry);sync();}});
 root.addEventListener('click',event=>{const remove=event.target.closest('[data-unexclude-country]'),reset=event.target.closest('[data-exclude-reset]');if(remove)selected.delete(remove.dataset.unexcludeCountry);else if(reset)selected.clear();else return;sync();});
 root.querySelector('input[type="search"]').addEventListener('input',event=>{const query=event.target.value.trim().toLocaleLowerCase();let visible=0;root.querySelectorAll('[data-country-option]').forEach(label=>{const matches=label.textContent.toLocaleLowerCase().includes(query);label.hidden=!matches;if(matches)visible++;});root.querySelector('.country-exclusion-empty').hidden=!!visible;});
 root.closest('.dialog-body').querySelector('[name="country"]')?.addEventListener('change',sync);
 sync();
 return {reset(){selected.clear();sync();},value(){return [...selected].sort().join(',');}};
}
