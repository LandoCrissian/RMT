import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {stat} from 'node:fs/promises';
import {stickerRoster} from '../scripts/build-homepage-sticker-card.mjs';

test('homepage cards have one local artwork source per reviewed project, including the latest six and APEX Rising',async()=>{
 const roster=await stickerRoster();
 assert.equal(new Set(roster.map(p=>p.id)).size,roster.length);
 for(const id of ['guns-of-the-hood','digital-humans','rh-machines','toys-rh','hex-lings','rektobear','community-a03d19b5-8cb0-47b6-97a8-23ecf5e5f194'])
  assert.ok(roster.some(p=>p.id===id));
 for(const p of roster){
  const {width,height}=await sharp(process.cwd()+'/public'+p.source).metadata();
  assert.ok(width>0&&height>0,p.id);
 }
 for(const file of ['home-ecosystem-v2.jpg','home-ecosystem-v2-es.jpg']){
  const path='public/social/'+file;
  const {format,width,height}=await sharp(path).metadata();
  assert.deepEqual({format,width,height},{format:'jpeg',width:1200,height:630});
  assert.ok((await stat(path)).size<450000);
 }
});
