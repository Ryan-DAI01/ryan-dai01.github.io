import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(readFileSync(path.join(root,'site.config.json'),'utf8'));
const siteUrl = new URL(config.url);
if(siteUrl.protocol !== 'https:' || siteUrl.pathname !== '/' || siteUrl.search || siteUrl.hash || siteUrl.username || siteUrl.password) throw new Error('Set site.config.json to the HTTPS homepage origin.');
const pubs = JSON.parse(readFileSync(path.join(root,'publications.json'),'utf8'));
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const authors = p => (p.displayAuthors || p.authors).split(', ').map(name => {
  const author = name === 'Y Dai' ? '<strong>Yixiang Dai</strong>' : escape(name.replace(/^([A-Z]) /, '$1. '));
  const equal = p.equalContribution?.includes(name) ? '<sup class="equal-contribution" aria-label="Equal contribution">*</sup>' : '';
  const role = p.correspondingAuthors?.includes(name) ? ' <em>(corresponding author)</em>' : '';
  return author + equal + role;
}).join(', ');
const external = ' target="_blank" rel="noopener noreferrer"';
const venue = p => '<p class="venue"><em>'+escape(p.venue.replace(/^\d{4} /,''))+'</em>, <span class="paper-year">'+p.year+'</span></p>';
const actions = p => '<div class="paper-actions"><a href="'+escape(p.url)+'"'+external+' aria-label="Read paper: '+escape(p.title)+'">paper</a>'+
  (p.code?'<a href="'+escape(p.code)+'"'+external+' aria-label="Source code for '+escape(p.title)+'">code</a>':'')+
  (p.dataset?'<a href="'+escape(p.dataset)+'"'+external+' aria-label="Dataset for '+escape(p.title)+'">dataset</a>':'')+
  '<button type="button" class="cite-button link-button" data-cite="'+escape(p.id)+'" aria-label="Cite: '+escape(p.title)+'" hidden>cite</button></div>';
function scholarLink(p) {
  const url = p.citesId
    ? 'https://scholar.google.com/scholar?hl=en&cites=' + p.citesId
    : 'https://scholar.google.com/citations?view_op=view_citation&hl=en&user=QMw7WTEAAAAJ&citation_for_view=QMw7WTEAAAAJ:' + p.scholarId;
  const context = p.citesId ? ' on Google Scholar' : '';
  const label = p.citesId ? 'Cited by ' + p.citations : 'Google Scholar';
  return `<a class="citation-count" href="${escape(url)}"${external} aria-label="${label}${context} for ${escape(p.title)}">${label}</a>`;
}
function paper(p) {
  return '<article class="publication-row" data-id="'+escape(p.id)+'" aria-labelledby="title-'+escape(p.id)+'">'+
    '<h3 id="title-'+escape(p.id)+'"><a href="'+escape(p.url)+'"'+external+'>'+escape(p.title)+'</a></h3>'+
    '<p class="authors">'+authors(p)+'</p>'+venue(p)+
    '<div class="publication-bottom">'+actions(p)+scholarLink(p)+'</div></article>';
}
function selectedWork(p) {
  const s = p.selected;
  return '<article class="selected-work" data-work="'+escape(p.id)+'" aria-labelledby="selected-title-'+escape(p.id)+'">'+
    '<a class="research-image" href="'+escape(s.image)+'"'+external+' data-figure="'+escape(p.title)+'" data-caption="'+escape(s.caption)+'" aria-label="Enlarge figure: '+escape(p.title)+'">'+
    '<img src="'+escape(s.image)+'" alt="'+escape(s.alt)+'" width="'+s.width+'" height="'+s.height+'" loading="lazy"></a>'+
    '<div class="research-copy"><h3 id="selected-title-'+escape(p.id)+'"><a href="'+escape(p.url)+'"'+external+'>'+escape(p.title)+'</a></h3>'+
    '<p class="authors">'+authors(p)+'</p>'+venue(p)+actions(p)+'<p class="paper-description">'+escape(s.description)+'</p></div></article>';
}
const selected = pubs.filter(p=>p.selected).sort((a,b)=>a.selected.order-b.selected.order);
const years = [...new Set(pubs.map(p => p.year))].sort((a,b) => b-a);
const html = years.map(year => {
  const entries = pubs.filter(p => p.year === year).map(paper).join('\n');
  return `<section class="publication-group" aria-labelledby="year-${year}"><h3 id="year-${year}">${year}</h3><div>${entries}</div></section>`;
}).join('\n');
const updated = new Date(config.scholarUpdated).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
});
const out=path.join(root,'docs');
mkdirSync(out,{recursive:true});
let template=readFileSync(path.join(root,'src/index.template.html'),'utf8');
template=template.replaceAll('{{SITE_URL}}',siteUrl.href)
  .replace('{{PUBLICATIONS}}',html)
  .replace('{{PUBLICATION_COUNT}}',pubs.length)
  .replace('{{CITATION_TOTAL}}',pubs.reduce((total, p) => total + (p.citations ?? 0), 0))
  .replace('{{SCHOLAR_UPDATED}}',updated)
  .replace('{{YEAR_OPTIONS}}',years.map(year => `<option>${year}</option>`).join(''))
  .replace('{{SELECTED_WORKS}}',selected.map(selectedWork).join(''))
  .replace('{{PUBLICATION_DATA}}',JSON.stringify(pubs).replace(/</g,'\\u003c'));
const assetVersion = name => createHash('sha256').update(readFileSync(path.join(root,'src',name))).digest('hex').slice(0,12);
template=template.replace('href="styles.css"','href="styles.css?v='+assetVersion('styles.css')+'"').replace('src="main.js"','src="main.js?v='+assetVersion('main.js')+'"');
if (/\{\{[A-Z_]+\}\}/.test(template)) throw new Error('Unresolved template');
writeFileSync(path.join(out,'index.html'),template);
for(const file of ['styles.css','main.js','assets']) cpSync(path.join(root,'src',file),path.join(out,file),{recursive:true});
writeFileSync(path.join(out,'.nojekyll'),'');
writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+siteUrl.href+'sitemap.xml\n');
writeFileSync(path.join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+siteUrl.href+'</loc><lastmod>'+new Date().toISOString().slice(0,10)+'</lastmod></url></urlset>');
console.log('Built '+pubs.length+' publications and '+selected.length+' selected works.');
