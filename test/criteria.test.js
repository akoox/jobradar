import test from 'node:test';
import assert from 'node:assert/strict';
import {extractCriteria} from '../src/criteria.js';

test('requirements preserve every source item and separate preferred criteria from tasks and company text',()=>{
  const items=Array.from({length:9},(_,i)=>`Qualification ${i+1}: ${'Full source wording. '.repeat(20)}`.trim());
  const source=['About us','We are a great company.','➡️ What you’ll do','Build ML models.','➡️ What we’re looking for',...items,'Nice to have','French is a plus, not a requirement.','➡️ What we can offer you','Free snacks.'].join('\n');
  const result=extractCriteria(source);
  assert.equal(result.mode,'sections');assert.equal(result.groups.length,2);
  assert.deepEqual(result.groups[0].items,items);assert.equal(result.groups[1].kind,'preferred');
  assert.deepEqual(result.groups[1].items,['French is a plus, not a requirement.']);
  assert.deepEqual(result.responsibilities[0].items,['Build ML models.']);
  assert.ok(!JSON.stringify(result).includes('Free snacks'));assert.ok(!JSON.stringify(result).includes('great company'));
});
test('inline headings and unknown all-caps section boundaries do not contaminate criteria',()=>{
  const result=extractCriteria('Minimum qualifications: Python proficiency\nProduction ML experience\nAPPLICATION PROCESS\nSend us your CV.\nPreferred qualifications:\nExperience with SQL.');
  assert.deepEqual(result.groups[0].items,['Python proficiency','Production ML experience']);
  assert.deepEqual(result.groups[1].items,['Experience with SQL.']);
});
test('unstructured sources use honest excerpt labels and keep the original sentences intact',()=>{
  const text='We have decades of experience making software. You must have Python experience. Applicants should be enrolled in a computer science degree. We offer free snacks.';
  const result=extractCriteria(text);assert.equal(result.mode,'excerpts');
  assert.deepEqual(result.groups[0].items,['You must have Python experience.','Applicants should be enrolled in a computer science degree.']);
  assert.equal(extractCriteria('Our company makes software and offers a friendly workplace.').mode,'none');
});

test('company-specific headings keep required, preferred and location content separate',()=>{
  const source='About you\nPython expertise.\nIt would be great if you\nHave open source contributions.\nWhere You’ll Be\nLondon.\nWhat we look for:\nProduction ML experience.\nAbout Databricks\nCompany introduction.';
  const result=extractCriteria(source);
  assert.deepEqual(result.groups.map(g=>g.kind),['requirements','preferred','requirements']);
  assert.deepEqual(result.groups.map(g=>g.items),[['Python expertise.'],['Have open source contributions.'],['Production ML experience.']]);
});
