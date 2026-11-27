import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
const built=buildSync({entryPoints:['lib/discovery-carousel.ts'],bundle:true,format:'esm',write:false});
const {canAutoAdvance,carouselInterval,moveHomepageWidget,homepageWidgetGroup}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
test('auto rotation observes visibility, user pause, interaction, and reduced motion',()=>{
  const active={count:3,visible:true,reducedMotion:false,paused:false,interacting:false};
  assert.equal(canAutoAdvance(active),true);
  for(const conditions of [{count:0},{count:1},{visible:false},{paused:true},{reducedMotion:true},{interacting:true}]){
    assert.equal(canAutoAdvance({...active,...conditions}),false);
  }
  for(const delay of Object.values(carouselInterval))assert.ok(delay>=5000&&delay<=6000);
  assert.notEqual(carouselInterval.arrivals,carouselInterval.calendar);
});
test('saved preferences can move items only within the relevant homepage zone',()=>{
  const existing=['library','calendar','explore','arrivals'];
  assert.deepEqual(existing.filter(key=>homepageWidgetGroup(key)==='primary'),['calendar','arrivals']);
  assert.deepEqual(existing.filter(key=>homepageWidgetGroup(key)==='secondary'),['library','explore']);
  assert.deepEqual(moveHomepageWidget(existing,'calendar',-1),existing);
  assert.deepEqual(moveHomepageWidget(existing,'calendar',1),['library','arrivals','explore','calendar']);
  assert.deepEqual(moveHomepageWidget(existing,'library',1),['explore','calendar','library','arrivals']);
});

test('V4 shares interaction guards without changing the arrivals cadence',()=>{
 assert.equal(carouselInterval.arrivals,5500);
 assert.equal(carouselInterval.featured,6000);
 assert.equal(canAutoAdvance({count:2,visible:true,reducedMotion:true,paused:false,interacting:false}),false);
});
