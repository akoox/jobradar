import {DEFAULT_FILTERS,FILTER_OPTIONS,COUNTRY_ALIASES} from './domain.js';
export const COUNTRIES=['IL',...Object.keys(COUNTRY_ALIASES).filter(code=>code!=='IL')];
export function cleanFilters(input){
  const filters={...DEFAULT_FILTERS};
  for(const [key,options] of Object.entries(FILTER_OPTIONS))if(input[key]!==undefined){
    const selected=options.find(value=>String(value)===String(input[key]));
    if(selected===undefined)throw new Error('Invalid filter');filters[key]=selected;
  }
  if(input.country!==undefined){if(input.country!=='all'&&!COUNTRIES.includes(input.country))throw new Error('Invalid country');filters.country=input.country;}
  if(input.excludeCountries!==undefined){
    if(typeof input.excludeCountries!=='string'||input.excludeCountries.length>400)throw new Error('Invalid country');
    const codes=input.excludeCountries?input.excludeCountries.split(',').map(code=>code.trim().toUpperCase()):[];
    if(codes.some(code=>!COUNTRIES.includes(code)))throw new Error('Invalid country');
    filters.excludeCountries=[...new Set(codes)].sort().join(',');
  }
  filters.query=String(input.query||'').slice(0,200);return filters;
}
