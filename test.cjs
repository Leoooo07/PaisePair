'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {compare, exportCSV, samples, candidatePage} = require('./cli.cjs');
const header = 'id,date,party,amount,reference\n';
const invoice = header + 'I1,2024-02-29,Maple Works,80.05,PO1';
const payment = header + 'P1,03/03/2024,  maple  works ,80.05,po1';

test('demo covers all outcomes and preserves every source row exactly once', () => {
  const r = compare(...samples);
  assert.equal(r.filter(x => x.status === 'Matched').length,4);
  assert.equal(r.filter(x => x.status === 'Review').length,5);
  assert.equal(r.filter(x => x.status === 'Unmatched').length,2);
  assert.equal(r.filter(x => x.status === 'Matched').reduce((s,x) => s+x.invoice.amount,0),5029050);
  for (const [key,n] of [['invoice',7], ['payment',8]]) {
    const ids = r.filter(x => x[key]).map(x => x[key].id);
    assert.equal(ids.length,n); assert.equal(new Set(ids).size,n);
  }
});
test('leap day and inclusive symmetric window', () => {
  assert.equal(compare(invoice,payment,3)[0].status,'Matched');
  assert.equal(compare(payment,invoice,3)[0].status,'Matched');
  assert.equal(compare(invoice,payment,2).length,2);
  assert.equal(compare(invoice,payment,0)[0].status,'Unmatched');
  assert.throws(() => compare(invoice.replace('2024','2023'),payment), /valid/);
  for (const n of [1.1,-1,366,NaN]) assert.throws(() => compare(invoice,payment,n),/whole number/);
});
test('rupees, paise and thousands grouping are exact', () => {
  for (const v of ['"₹1,24,599.90"', '"INR 124,599.90"', '124599.9']) {
    const r = compare(invoice.replace('80.05',v),payment.replace('80.05','124599.90'));
    assert.equal(r[0].status,'Matched'); assert.equal(r[0].invoice.amount,12459990);
  }
  assert.equal(compare(invoice,payment.replace('80.05','80.06'))[0].status,'Unmatched');
  for (const v of ['0','-1','80.055','NaN','Infinity','1e4','"8,0"', '1000000000.01']) {
    assert.throws(() => compare(invoice.replace('80.05', v),payment),/positive INR/);
  }
});
test('UTF-8 BOM, custom column order, embedded commas, quotes and newlines', () => {
  const a = '\uFEFFParty,Date,id,Amount\r\n"सखी, ""Print""\r\nWorks",2026-01-01,K1,20';
  const b = a.replace('K1','K2').replace('Print','print');
  assert.equal(compare(a,b,0)[0].status,'Matched');
  assert.match(exportCSV(compare(a,b)), /सखी, ""Print""/);
});
test('same amount with another party never pairs', () => {
  assert.ok(compare(invoice,payment.replace('maple','cedar')).every(x=>x.status==='Unmatched'));
});
test('ambiguous partner on either side prevents reuse even with matching references', () => {
  const many = invoice + '\nI2,2024-03-02,Maple Works,80.05,PO2';
  for (const r of [compare(many,payment),compare(payment,many)]) {
    assert.equal(r.length,3);
    assert.ok(r.every(x=>x.status==='Review'));
  }
});
test('conflicting references and missing references', () => {
  assert.ok(compare(invoice,payment.replace('po1','xx')).every(x=>x.status==='Review'));
  assert.equal(compare(invoice,payment.replace('po1',''))[0].status,'Matched');
});
test('rejects repeated IDs and malformed tables without silent omissions', () => {
  for (const bad of ['', header, invoice.replace('amount','total'), invoice.replace('date','ID'),
    invoice + '\ni1,2024-03-01,Paper,1,',invoice + ',extra',invoice + '"',invoice.replace('I1','"I1')]) {
    assert.throws(() => compare(bad,payment), /Invoices/);
  }
});
test('spreadsheet-triggering input is neutralized on export', () => {
  const out = exportCSV(compare(invoice.replace('I1','=2+2'),payment.replace('P1','@test')));
  assert.ok(out.includes("\"'=2+2\"")); assert.ok(out.includes("\"'@test\""));
});
test('review reveals the fifth candidate and respects both ends of the date window', () => {
  const payments = header + ['2024-03-03','2024-02-28','2024-02-29','2024-03-01','2024-02-26',
    '2024-03-04','2024-02-25'].map((d,i)=>'P'+i+','+d+',Maple Works,80.05,REF'+i).join('\n');
  const rows = compare(invoice, payments);
  const before = exportCSV(rows);
  const first = candidatePage(rows[0]);
  assert.equal(first.count,5);
  assert.deepEqual(Array.from(first.items,r=>r.id),['P4','P1','P2','P3','P0']);
  assert.equal(first.items[4].date,'2024-03-03');
  assert.equal(first.items[4].ref,'REF0');
  assert.equal(candidatePage(rows[1]).items[0].id,'I1');
  assert.equal(candidatePage(rows[0],1),null);
  assert.equal(candidatePage(rows.at(-1)),null);
  assert.equal(candidatePage(compare(invoice,payment)[0]),null);
  assert.equal(rows.filter(r=>r.status==='Review').length,6);
  assert.equal(exportCSV(rows),before);
});
test('dense input stays ambiguous without assigning by order', () => {
  const make = prefix => header + Array.from({length:20000},(_,i)=>prefix+i+',2026-04-01,V,12,').join('\n');
  const r=compare(make('A'),make('B'));
  assert.equal(r.length,40000);
  assert.ok(r.every(x=>x.status==='Review' && x.reason.startsWith('20000 candidates')));
  assert.equal(candidatePage(r[0]).items.length,20);
  assert.equal(candidatePage(r[0],999).items.at(-1).id,'B19999');
  assert.equal(candidatePage(r.at(-1),999).items.at(-1).id,'A19999');
  assert.equal(candidatePage(r[0],1000),null);
});
test('CLI produces a report and refuses to overwrite it', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'paisepair-test-'));
  const files = ['in.csv','pay.csv','out.csv'].map(name=>path.join(dir,name));
  t.after(() => {
    for (const f of files) if (fs.existsSync(f)) fs.unlinkSync(f);
    fs.rmdirSync(dir);
  });
  samples.forEach((s,i)=>fs.writeFileSync(files[i],s));
  const run = () => spawnSync(process.execPath,[path.join(__dirname,'cli.cjs'),...files],{encoding:'utf8'});
  const first = run(); assert.equal(first.status,0,first.stderr);
  assert.equal(fs.readFileSync(files[2],'utf8'),exportCSV(compare(...samples)));
  assert.match(run().stderr,/exists/);
});

function page() {
  const vm = require('node:vm');
  const html = fs.readFileSync(path.join(__dirname, 'PaisePair.html'), 'utf8');
  const downloads = [];
  const element = () => ({
    value:'', files:[], style:{}, children:[], open:false, textContent:'',
    append(node) { this.children.push(node); },
    remove() {}, click() { downloads.push(this); },
    setAttribute(name, value) { this[name] = value; },
    showModal() { this.open = true; },
    close() { this.open = false; this.onclose?.(); },
    replaceChildren() { this.children = []; },
    insertRow() { const row = element(); this.append(row); return row; },
    insertCell() { return this.insertRow(); }
  });
  const ids = Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(m => [m[1],element()]));
  ids.days.value = '3';
  const tabs = Array.from({length:4},element);
  const document = {
    getElementById:id=>ids[id], querySelectorAll:()=>tabs, createElement:element, body:element()
  };
  const context = vm.createContext({document, TextDecoder, Blob, setTimeout:fn=>fn(),
    URL:{createObjectURL:blob=>blob, revokeObjectURL() {}}});
  for (const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)) {
    vm.runInContext(script[1],context);
  }
  return {ids, tabs, downloads};
}

test('review dialog paginates one record, shows references as text and clears on close', async () => {
  const {ids,tabs,downloads} = page();
  ids.invTemplate.onclick(); ids.payTemplate.onclick();
  assert.equal(await downloads[0].href.text(), samples[0]);
  assert.equal(await downloads[1].href.text(), samples[1]);
  const many = header + Array.from({length:21},(_,i)=>
    'P'+i+',2024-03-01,Maple Works,80.05,'+(i===20?'<b>last</b>':'')).join('\n');
  ids.import.onclick();
  ids.invoiceInput.files = [new Blob([invoice])];
  ids.paymentInput.files = [new Blob([many])];
  await ids.run.onclick();
  tabs[2].onclick();
  ids.query.value='I1'; ids.query.oninput();
  const open = () => ids.rows.children[0].children[5].children[0].onclick();
  open();
  assert.equal(ids.review.open,true);
  assert.equal(ids.reviewTitle.textContent,'Possible payments');
  assert.match(ids.sourceRecord.textContent,/I1.*80.05.*PO1/);
  assert.equal(ids.candidates.children.length,20);
  assert.equal(ids.candidates.children[0].children[0].textContent,'No reference');
  ids.later.onclick();
  assert.equal(ids.candidateRange.textContent,'21 of 21');
  assert.equal(ids.candidates.children.length,1);
  assert.equal(ids.later.disabled,true);
  assert.equal(ids.candidates.children[0].children[0].textContent,'Reference <b>last</b>');
  ids.earlier.onclick();
  assert.equal(ids.candidates.start,1);
  ids.closeReview.onclick();
  assert.equal(ids.review.open,false);
  assert.equal(ids.candidates.children.length,0);
  assert.equal(ids.sourceRecord.textContent,'');
  assert.equal(ids.later.onclick,null);
  assert.equal(ids.query.value,'I1');
  assert.equal(ids.rows.children.length,1);
  ids.query.value='P20'; ids.query.oninput();
  open();
  assert.equal(ids.reviewTitle.textContent,'Possible invoices');
  assert.equal(ids.candidates.children[0].textContent,'I1 · 2024-02-29');
  assert.equal(ids.pairs.textContent,0);
});

test('page controls with a minimal DOM including file import, filters, export and reset', async () => {
  const {ids,tabs,downloads} = page();
  assert.equal(ids.amount.textContent,'₹50,290.50');
  tabs[2].onclick();
  assert.equal(ids.rows.children.length,5);
  ids.query.value = 'BANYAN'; ids.query.oninput();
  assert.equal(ids.rows.children.length,3);
  ids.export.onclick();
  assert.equal(await downloads[0].href.text(),exportCSV(compare(...samples)).slice(1));
  assert.match(downloads[0].download,/sample/);
  ids.subset.onclick();
  assert.equal(downloads[1].download,'paisepair-sample-filtered.csv');
  const selected = await downloads[1].href.text();
  assert.equal(selected.trim().split('\r\n').length,4);
  assert.ok(!selected.includes('Marigold') && selected.includes('Banyan'));
  ids.query.value = 'nonexistent'; ids.query.oninput();
  assert.equal(ids.subset.disabled,true);
  ids.subset.onclick();
  assert.equal(downloads.length,2);
  async function submit(i, p) {
    ids.import.onclick();
    ids.invoiceInput.files = [new Blob([i])];
    ids.paymentInput.files = [new Blob([p])];
    await ids.run.onclick();
  }
  const many = header + Array.from({length:51},(_,n)=>'I'+n+',2024-03-01,Harbour,10,').join('\n');
  await submit(many,payment);
  assert.equal(ids.subset.disabled,true);
  ids.query.value='Harbour'; ids.query.oninput();
  assert.equal(ids.rows.children.length,40);
  ids.next.onclick();
  assert.equal(ids.rows.children.length,11);
  ids.subset.onclick();
  assert.equal(downloads[2].download,'paisepair-filtered.csv');
  assert.equal((await downloads[2].href.text()).trim().split('\r\n').length,52);
  await submit(invoice,payment);
  assert.equal(ids.subset.disabled,true);
  assert.equal(ids.dialog.open,false);
  assert.equal(ids.mode.textContent,'Local files');
  assert.equal(ids.pairs.textContent,1);
  assert.equal(ids.amount.textContent,'₹80.05');
  ids.days.value = '1'; ids.days.onchange();
  assert.equal(ids.unpaired.textContent,2);
  await submit(invoice,invoice);
  assert.match(ids.err.textContent,/same content/);
  assert.equal(ids.dialog.open,true);
  assert.equal(ids.unpaired.textContent,2);
  ids.cancel.onclick();
  ids.clear.onclick();
  assert.equal(ids.mode.textContent,'Sample data');
  assert.equal(ids.clear.hidden,true);
});

test('party search ignores repeated whitespace without changing source exports', async () => {
  const {ids,tabs,downloads} = page();
  tabs[2].onclick();
  ids.query.value = 'Banyan  Studio'; ids.query.oninput();
  assert.equal(ids.rows.children.length,3);
  ids.subset.onclick();
  assert.equal((await downloads[0].href.text()).trim().split('\r\n').length,4);

  ids.import.onclick();
  ids.invoiceInput.files = [new Blob([invoice.replace('Maple Works','Maple  Works')])];
  ids.paymentInput.files = [new Blob([payment])];
  await ids.run.onclick();
  tabs[0].onclick();
  ids.query.value = 'Maple Works'; ids.query.oninput();
  assert.equal(ids.rows.children.length,1);
  ids.subset.onclick();
  assert.match(await downloads[1].href.text(), /Maple  Works/);
  ids.query.value = 'I1'; ids.query.oninput();
  assert.equal(ids.rows.children.length,1);
  ids.query.value = 'PO1'; ids.query.oninput();
  assert.equal(ids.rows.children.length,1);
});

test('window preview does not change the active reconciliation',()=>{
 const {ids}=page();
 assert.match(ids.delta.textContent,/4 → 2 pairs/);
 ids.trial.value='3';ids.simulate.onclick();
 assert.match(ids.delta.textContent,/0 removed · 0 added/);
 ids.trial.value='-1';ids.simulate.onclick();
 assert.match(ids.delta.textContent,/365/);
 assert.equal(ids.days.value,'3');
});
